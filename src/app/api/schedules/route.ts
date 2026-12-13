import { NextResponse } from "next/server";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
} from "@/lib/firebase-admin";
import { prepareAuditLog } from "@/lib/firebase-audit";
import { getFirebaseMemberProfile } from "@/lib/firebase-member-profile";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";
import type { DayOfWeek, SessionType, WeeklyScheduleTemplate } from "@/types/yoga";

export const runtime = "nodejs";

const DAYS = new Set<DayOfWeek>(["Senin", "Selasa", "Rabu", "Kamis", "Jumat"]);
const SESSION_TYPES = new Set<SessionType>(["pagi", "sore"]);
const LEVELS = new Set(["Semua Level", "Pemula", "Menengah", "Lanjutan"]);
const SCHEDULE_FIELDS = new Set([
  "id",
  "dayOfWeek",
  "sessionType",
  "timeRange",
  "className",
  "tutorId",
  "room",
  "maxCapacity",
  "level",
  "description",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSchedule(value: unknown): value is WeeklyScheduleTemplate {
  if (!isRecord(value) || !Object.keys(value).every((field) => SCHEDULE_FIELDS.has(field))) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    DAYS.has(value.dayOfWeek as DayOfWeek) &&
    SESSION_TYPES.has(value.sessionType as SessionType) &&
    typeof value.timeRange === "string" &&
    value.timeRange.length > 0 &&
    typeof value.className === "string" &&
    value.className.trim().length > 0 &&
    typeof value.tutorId === "string" &&
    typeof value.room === "string" &&
    typeof value.maxCapacity === "number" &&
    Number.isInteger(value.maxCapacity) &&
    value.maxCapacity >= 1 &&
    value.maxCapacity <= 100 &&
    typeof value.level === "string" &&
    LEVELS.has(value.level) &&
    typeof value.description === "string"
  );
}

async function authenticate(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!idToken) {
    return NextResponse.json({ error: "Token autentikasi tidak ditemukan." }, { status: 401 });
  }

  let user: { uid: string; email?: string; role: "admin" | "tutor" | "member" };
  try {
    const decodedToken = await getFirebaseAdminAuth().verifyIdToken(idToken);
    const role = decodedToken.role;
    if (role !== "admin" && role !== "tutor" && role !== "member") {
      return NextResponse.json({ error: "Akun tidak memiliki peran yang valid." }, { status: 403 });
    }
    user = { uid: decodedToken.uid, email: decodedToken.email, role };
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
      console.error("Could not verify tutor account status for schedules:", error);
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
          { error: "Jadwal tersedia setelah membership diaktifkan oleh Admin." },
          { status: 403 }
        );
      }
    }

    const [snapshot, scheduleMetadata] = await Promise.all([
      firestore.collection("schedules").get(),
      firestore.collection("studio_config").doc("schedules").get(),
    ]);
    let schedules = snapshot.docs.map(
      (document) => ({ id: document.id, ...document.data() }) as WeeklyScheduleTemplate
    );
    if (user.role === "tutor") {
      const tutor = user.email ? await getFirebaseTutorProfile(user.uid, user.email) : null;
      if (!tutor) {
        return NextResponse.json({ error: "Profil tutor tidak ditemukan." }, { status: 404 });
      }
      schedules = schedules.filter((schedule) => schedule.tutorId === tutor.id);
    }

    return NextResponse.json(
      { schedules, needsMigration: snapshot.empty && !scheduleMetadata.exists },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not fetch class schedules:", error);
    return NextResponse.json({ error: "Jadwal kelas gagal dimuat dari server." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const user = await authenticate(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Akses hanya tersedia untuk admin." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.schedules) ||
    payload.schedules.length > 100 ||
    !payload.schedules.every(isSchedule) ||
    new Set(payload.schedules.map((schedule) => schedule.id)).size !== payload.schedules.length
  ) {
    return NextResponse.json({ error: "Data jadwal kelas tidak valid." }, { status: 400 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const schedulesCollection = firestore.collection("schedules");
    const existing = await schedulesCollection.get();
    if (existing.size + payload.schedules.length + 1 > 500) {
      return NextResponse.json({ error: "Jumlah data jadwal melebihi batas." }, { status: 400 });
    }
    const existingById = new Map(
      existing.docs.map((document) => [document.id, document.data().tutorId])
    );
    const newlyAssignedTutorIds = [
      ...new Set(
        payload.schedules
          .filter((schedule) => existingById.get(schedule.id) !== schedule.tutorId)
          .map((schedule) => schedule.tutorId)
      ),
    ];
    const tutorProfiles = await Promise.all(
      newlyAssignedTutorIds.map((tutorId) => firestore.collection("tutors").doc(tutorId).get())
    );
    if (
      tutorProfiles.some(
        (profile) => !profile.exists || profile.data()?.active === false
      )
    ) {
      return NextResponse.json(
        { error: "Jadwal baru hanya dapat diberikan kepada tutor aktif yang memiliki profil." },
        { status: 400 }
      );
    }

    const scheduleIds = new Set(payload.schedules.map((schedule) => schedule.id));
    const batch = firestore.batch();
    existing.docs.forEach((document) => {
      if (!scheduleIds.has(document.id)) batch.delete(document.ref);
    });
    payload.schedules.forEach((schedule) => {
      const { id, ...data } = schedule;
      batch.set(schedulesCollection.doc(id), data);
    });
    batch.set(firestore.collection("studio_config").doc("schedules"), { initialized: true });
    const audit = prepareAuditLog(firestore, user, {
      action: "schedule.updated",
      entityType: "schedule",
      entityId: "weekly",
      summary: `Jadwal mingguan diperbarui menjadi ${payload.schedules.length} sesi.`,
    });
    batch.create(audit.ref, audit.data);
    await batch.commit();

    return NextResponse.json({ saved: payload.schedules.length }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not save class schedules:", error);
    return NextResponse.json({ error: "Jadwal kelas gagal disimpan ke server." }, { status: 503 });
  }
}
