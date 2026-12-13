import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
} from "@/lib/firebase-admin";
import { prepareAuditLog } from "@/lib/firebase-audit";
import { getFirebaseMemberProfile } from "@/lib/firebase-member-profile";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";
import type {
  DailyClassSession,
  DayOfWeek,
  SessionType,
  UserRole,
  WeeklyScheduleTemplate,
} from "@/types/yoga";

export const runtime = "nodejs";

const DAYS = new Set<DayOfWeek>(["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]);
const SESSION_TYPES = new Set<SessionType>(["pagi", "sore"]);
const STATUSES = new Set(["scheduled", "active", "completed", "cancelled"]);
const ROLES = new Set<UserRole>(["admin", "tutor", "member"]);
const SESSION_FIELDS = new Set([
  "id",
  "templateId",
  "date",
  "dayOfWeek",
  "sessionType",
  "timeRange",
  "className",
  "tutorId",
  "tutorName",
  "room",
  "maxCapacity",
  "status",
  "qrCodeToken",
  "qrCodeActive",
  "cancelReason",
  "cancelledAt",
  "cancelledBy",
]);
const TUTOR_IMMUTABLE_SESSION_FIELDS = [
  "templateId",
  "date",
  "dayOfWeek",
  "sessionType",
  "timeRange",
  "className",
  "tutorId",
  "tutorName",
  "room",
  "maxCapacity",
] as const;
const AUDITED_SESSION_FIELDS = [
  "templateId",
  "date",
  "dayOfWeek",
  "sessionType",
  "timeRange",
  "className",
  "tutorId",
  "tutorName",
  "room",
  "maxCapacity",
  "status",
  "qrCodeToken",
  "qrCodeActive",
  "cancelReason",
  "cancelledAt",
  "cancelledBy",
] as const;

interface AuthenticatedUser {
  uid: string;
  email?: string;
  role: UserRole;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function createSecureQrToken(): string {
  return randomBytes(32).toString("base64url");
}

function isSecureQrToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

function getDayOfWeek(date: string): DayOfWeek | undefined {
  const parsedDate = new Date(`${date}T12:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    return undefined;
  }
  const weekdays: Partial<Record<number, DayOfWeek>> = {
    1: "Senin",
    2: "Selasa",
    3: "Rabu",
    4: "Kamis",
    5: "Jumat",
  };
  return weekdays[parsedDate.getUTCDay()];
}

function hasSameTutorSessionDetails(
  requested: DailyClassSession,
  existing: DailyClassSession
): boolean {
  return TUTOR_IMMUTABLE_SESSION_FIELDS.every((field) => requested[field] === existing[field]);
}

function isSession(value: unknown): value is DailyClassSession {
  if (!isRecord(value) || !Object.keys(value).every((field) => SESSION_FIELDS.has(field))) {
    return false;
  }

  const cancelledBy = value.cancelledBy;
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.templateId === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(value.date)) &&
    DAYS.has(value.dayOfWeek as DayOfWeek) &&
    SESSION_TYPES.has(value.sessionType as SessionType) &&
    typeof value.timeRange === "string" &&
    typeof value.className === "string" &&
    typeof value.tutorId === "string" &&
    typeof value.tutorName === "string" &&
    typeof value.room === "string" &&
    typeof value.maxCapacity === "number" &&
    Number.isInteger(value.maxCapacity) &&
    value.maxCapacity >= 1 &&
    value.maxCapacity <= 100 &&
    typeof value.status === "string" &&
    STATUSES.has(value.status) &&
    typeof value.qrCodeToken === "string" &&
    value.qrCodeToken.length <= 200 &&
    typeof value.qrCodeActive === "boolean" &&
    (value.cancelReason === undefined || typeof value.cancelReason === "string") &&
    (value.cancelledAt === undefined || typeof value.cancelledAt === "string") &&
    (cancelledBy === undefined ||
      (isRecord(cancelledBy) &&
        ROLES.has(cancelledBy.role as UserRole) &&
        typeof cancelledBy.name === "string"))
  );
}

async function authenticate(request: Request): Promise<AuthenticatedUser | NextResponse> {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!idToken) {
    return NextResponse.json({ error: "Token autentikasi tidak ditemukan." }, { status: 401 });
  }

  let user: AuthenticatedUser;
  try {
    const decodedToken = await getFirebaseAdminAuth().verifyIdToken(idToken);
    if (!ROLES.has(decodedToken.role as UserRole)) {
      return NextResponse.json({ error: "Akun tidak memiliki peran yang valid." }, { status: 403 });
    }
    user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      role: decodedToken.role as UserRole,
    };
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firebase Authentication." },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Token tidak valid atau sudah kedaluwarsa." }, { status: 401 });
  }

  if (user.role === "tutor") {
    try {
      const tutor = user.email ? await getFirebaseTutorProfile(user.uid, user.email) : null;
      if (!tutor || tutor.active === false) {
        return NextResponse.json({ error: "Akun tutor tidak aktif atau profil tidak ditemukan." }, { status: 403 });
      }
    } catch (error) {
      if (error instanceof FirebaseAdminConfigurationError) {
        return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
      }
      console.error("Could not verify tutor account status for sessions:", error);
      return NextResponse.json({ error: "Status akun tutor gagal diverifikasi." }, { status: 503 });
    }
  }
  return user;
}

export async function GET(request: Request) {
  const user = await authenticate(request);
  if (user instanceof NextResponse) return user;

  try {
    const firestore = getFirebaseAdminFirestore();
    if (user.role === "member") {
      const member = await getFirebaseMemberProfile(user.uid);
      if (!member || member.status !== "active" || member.archivedAt) {
        return NextResponse.json(
          { error: "Absensi dan sesi kelas tersedia setelah membership diaktifkan oleh Admin." },
          { status: 403 }
        );
      }
    }

    const [snapshot, metadata] = await Promise.all([
      firestore.collection("sessions").get(),
      firestore.collection("studio_config").doc("sessions").get(),
    ]);
    let sessions = snapshot.docs.map(
      (document) => ({ id: document.id, ...document.data() }) as DailyClassSession
    );

    if (user.role === "tutor") {
      const tutorProfile = user.email
        ? await getFirebaseTutorProfile(user.uid, user.email)
        : null;
      if (!tutorProfile) {
        return NextResponse.json({ error: "Profil tutor tidak ditemukan." }, { status: 404 });
      }
      sessions = sessions.filter((session) => session.tutorId === tutorProfile.id);
    }

    if (user.role === "member") {
      sessions = sessions.map((session) => ({ ...session, qrCodeToken: "" }));
    } else {
      const tokensToRotate = sessions.filter((session) => !isSecureQrToken(session.qrCodeToken));
      for (let offset = 0; offset < tokensToRotate.length; offset += 200) {
        const batch = firestore.batch();
        tokensToRotate.slice(offset, offset + 200).forEach((session) => {
          const qrCodeToken = createSecureQrToken();
          batch.update(firestore.collection("sessions").doc(session.id), { qrCodeToken });
          const audit = prepareAuditLog(firestore, user, {
            action: "session.qr.rotated",
            entityType: "session",
            entityId: session.id,
            summary: `Token QR untuk ${session.className} pada ${session.date} diperbarui.`,
          });
          batch.create(audit.ref, audit.data);
          session.qrCodeToken = qrCodeToken;
        });
        await batch.commit();
      }
    }

    return NextResponse.json(
      { sessions, needsMigration: snapshot.empty && !metadata.exists },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not fetch class sessions:", error);
    return NextResponse.json({ error: "Sesi kelas gagal dimuat dari server." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const user = await authenticate(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin" && user.role !== "tutor") {
    return NextResponse.json({ error: "Akses hanya tersedia untuk admin atau tutor." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.sessions) ||
    payload.sessions.length > 2000 ||
    !payload.sessions.every(isSession) ||
    new Set(payload.sessions.map((session) => session.id)).size !== payload.sessions.length
  ) {
    return NextResponse.json({ error: "Data sesi kelas tidak valid." }, { status: 400 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const sessionsCollection = firestore.collection("sessions");
    const sessions = payload.sessions as DailyClassSession[];
    const existingSessions = new Map<string, DailyClassSession | null>();
    for (let offset = 0; offset < sessions.length; offset += 300) {
      const group = sessions.slice(offset, offset + 300);
      const snapshots = await firestore.getAll(
        ...group.map((session) => sessionsCollection.doc(session.id))
      );
      snapshots.forEach((snapshot) => {
        existingSessions.set(
          snapshot.id,
          snapshot.exists
            ? ({ ...snapshot.data(), id: snapshot.id } as DailyClassSession)
            : null
        );
      });
    }

    let tutorProfile = null;
    let tutorTemplates = new Map<string, WeeklyScheduleTemplate>();
    if (user.role === "tutor") {
      tutorProfile = user.email
        ? await getFirebaseTutorProfile(user.uid, user.email)
        : null;
      if (!tutorProfile) {
        return NextResponse.json({ error: "Profil tutor tidak ditemukan." }, { status: 403 });
      }

      const templates = await firestore
        .collection("schedules")
        .where("tutorId", "==", tutorProfile.id)
        .get();
      tutorTemplates = new Map(
        templates.docs.map(
          (document) =>
            [document.id, { ...document.data(), id: document.id } as WeeklyScheduleTemplate] as const
        )
      );
    }

    const newSessionDates = [...new Set(
      sessions.filter((session) => !existingSessions.get(session.id)).map((session) => session.date)
    )];
    if (newSessionDates.length > 0) {
      const holidaySnapshots = await firestore.getAll(
        ...newSessionDates.map((date) => firestore.collection("holidays").doc(date))
      );
      const holidayByDate = new Map(
        holidaySnapshots
          .filter((snapshot) => snapshot.exists)
          .map((snapshot) => [snapshot.id, String(snapshot.data()?.name ?? "Hari libur")])
      );
      const holidaySession = sessions.find(
        (session) => !existingSessions.get(session.id) && holidayByDate.has(session.date)
      );
      if (holidaySession) {
        return NextResponse.json(
          {
            error: `Sesi tidak dapat dibuat pada hari libur "${holidayByDate.get(holidaySession.date)}" (${holidaySession.date}).`,
          },
          { status: 409 }
        );
      }
    }

    const canonicalSessions: DailyClassSession[] = [];
    for (const requested of sessions) {
      const existing = existingSessions.get(requested.id);
      if (requested.status === "cancelled" && existing?.status !== "cancelled") {
        return NextResponse.json(
          { error: "Gunakan alur pembatalan sesi agar kompensasi dan audit tersimpan bersama." },
          { status: 409 }
        );
      }

      if (user.role === "tutor" && tutorProfile) {
        if (existing) {
          if (
            existing.tutorId !== tutorProfile.id ||
            !hasSameTutorSessionDetails(requested, existing)
          ) {
            return NextResponse.json(
              { error: "Tutor hanya dapat mengubah status QR untuk sesi miliknya." },
              { status: 403 }
            );
          }

          if (existing.status === "cancelled" && requested.status !== "cancelled") {
            return NextResponse.json(
              { error: "Sesi yang dibatalkan tidak dapat diaktifkan kembali." },
              { status: 403 }
            );
          }

          if (
            (requested.status !== existing.status &&
              !(requested.status === "active" && requested.qrCodeActive)) ||
            (existing.status === "completed" &&
              requested.qrCodeActive !== existing.qrCodeActive) ||
            (existing.status === "cancelled" && requested.qrCodeActive)
          ) {
            return NextResponse.json(
              { error: "Tutor hanya dapat membuka atau menutup QR sesi miliknya." },
              { status: 403 }
            );
          }

          canonicalSessions.push({
            ...existing,
            status:
              requested.qrCodeActive && existing.status === "scheduled"
                ? "active"
                : existing.status,
            qrCodeActive: requested.qrCodeActive,
            qrCodeToken:
              !isSecureQrToken(existing.qrCodeToken) ||
              requested.qrCodeToken !== existing.qrCodeToken
                ? createSecureQrToken()
                : existing.qrCodeToken,
          });
          continue;
        }

        const template = tutorTemplates.get(requested.templateId);
        if (
          !template ||
          requested.id !== `session-${requested.date}-${template.id}` ||
          requested.tutorId !== tutorProfile.id ||
          requested.dayOfWeek !== template.dayOfWeek ||
          getDayOfWeek(requested.date) !== template.dayOfWeek ||
          requested.sessionType !== template.sessionType ||
          requested.timeRange !== template.timeRange ||
          requested.className !== template.className ||
          requested.room !== template.room ||
          requested.maxCapacity !== template.maxCapacity ||
          requested.status !== "scheduled" ||
          requested.qrCodeActive
        ) {
          return NextResponse.json(
            { error: "Tutor hanya dapat membuat sesi dari jadwal kelas miliknya." },
            { status: 403 }
          );
        }

        canonicalSessions.push({
          id: requested.id,
          templateId: template.id,
          date: requested.date,
          dayOfWeek: template.dayOfWeek,
          sessionType: template.sessionType,
          timeRange: template.timeRange,
          className: template.className,
          tutorId: tutorProfile.id,
          tutorName: tutorProfile.name,
          room: template.room,
          maxCapacity: template.maxCapacity,
          status: "scheduled",
          qrCodeToken: createSecureQrToken(),
          qrCodeActive: false,
        });
        continue;
      }

      canonicalSessions.push({
        ...requested,
        qrCodeToken:
          !existing ||
          !isSecureQrToken(existing.qrCodeToken) ||
          requested.qrCodeToken !== existing.qrCodeToken
            ? createSecureQrToken()
            : existing.qrCodeToken,
      });
    }

    for (let offset = 0; offset < canonicalSessions.length; offset += 200) {
      const batch = firestore.batch();
      canonicalSessions.slice(offset, offset + 200).forEach((session) => {
        const existing = existingSessions.get(session.id);
        const { id, ...data } = session;
        batch.set(sessionsCollection.doc(id), data);

        const changed =
          !existing ||
          AUDITED_SESSION_FIELDS.some((field) => {
            const previousValue = existing[field];
            const nextValue = session[field];
            return field === "cancelledBy"
              ? JSON.stringify(previousValue) !== JSON.stringify(nextValue)
              : previousValue !== nextValue;
          });
        if (!changed) return;

        const action =
          !existing
            ? "session.created"
            : session.status === "cancelled" && existing.status !== "cancelled"
              ? "session.cancelled"
              : existing.qrCodeActive !== session.qrCodeActive ||
                  existing.qrCodeToken !== session.qrCodeToken
                ? "session.qr.updated"
                : "session.updated";
        const summary =
          action === "session.cancelled"
            ? `Sesi ${session.className} pada ${session.date} dibatalkan${session.cancelReason ? `: ${session.cancelReason}` : "."}`
            : action === "session.created"
              ? `Sesi ${session.className} dibuat untuk ${session.date}.`
              : action === "session.qr.updated"
                ? `Status atau QR sesi ${session.className} pada ${session.date} diperbarui.`
                : `Data sesi ${session.className} pada ${session.date} diperbarui.`;
        const audit = prepareAuditLog(firestore, user, {
          action,
          entityType: "session",
          entityId: session.id,
          summary,
        });
        batch.create(audit.ref, audit.data);
      });
      await batch.commit();
    }

    await firestore.collection("studio_config").doc("sessions").set({ initialized: true });
    return NextResponse.json(
      { saved: canonicalSessions.length, sessions: canonicalSessions },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not save class sessions:", error);
    return NextResponse.json({ error: "Sesi kelas gagal disimpan ke server." }, { status: 503 });
  }
}
