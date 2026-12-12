import { NextResponse } from "next/server";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
} from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { getAvailableCompensation } from "@/lib/firebase-compensation";
import { prepareAuditLog } from "@/lib/firebase-audit";
import { getStudioDate } from "@/lib/studio-date";
import type {
  AttendanceRecord,
  CompensationRecord,
  DailyClassSession,
  Member,
} from "@/types/yoga";

export const runtime = "nodejs";
const STUDIO_TIME_ZONE = "Asia/Jakarta";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkInFailure(message: string) {
  return NextResponse.json({ success: false, message }, { status: 200 });
}

function isSecureQrToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

function isWithinScheduledClassTime(session: DailyClassSession, now: Date): boolean {
  const timeRange = /^(\d{1,2}):([0-5]\d)\s*-\s*(\d{1,2}):([0-5]\d)$/.exec(
    session.timeRange
  );
  if (!timeRange) return false;

  const startHour = Number(timeRange[1]);
  const startMinute = Number(timeRange[2]);
  const endHour = Number(timeRange[3]);
  const endMinute = Number(timeRange[4]);
  if (startHour > 23 || endHour > 23) return false;

  const parts = new Map(
    new Intl.DateTimeFormat("en-US", {
      timeZone: STUDIO_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value])
  );
  const sessionLocalDate = `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
  if (sessionLocalDate !== session.date) return false;

  const currentMinute = Number(parts.get("hour")) * 60 + Number(parts.get("minute"));
  const startTime = startHour * 60 + startMinute;
  const endTime = endHour * 60 + endMinute;
  return startTime < endTime && currentMinute >= startTime && currentMinute < endTime;
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) {
    return NextResponse.json({ error: "Token autentikasi tidak ditemukan." }, { status: 401 });
  }

  let uid: string;
  try {
    const decodedToken = await getFirebaseAdminAuth().verifyIdToken(idToken);
    if (decodedToken.role !== "member") {
      return NextResponse.json({ error: "Akses hanya tersedia untuk member." }, { status: 403 });
    }
    uid = decodedToken.uid;
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firebase Authentication." },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Token tidak valid atau sudah kedaluwarsa." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }
  if (
    !isRecord(payload) ||
    typeof payload.token !== "string" ||
    !payload.token.trim() ||
    payload.token.length > 200
  ) {
    return NextResponse.json({ error: "Data absensi tidak valid." }, { status: 400 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const token = payload.token.trim();
    if (!isSecureQrToken(token)) {
      return checkInFailure("QR lama tidak berlaku. Minta instruktur untuk memperbarui QR sesi.");
    }

    const matchingSessions = await firestore
      .collection("sessions")
      .where("qrCodeToken", "==", token)
      .limit(2)
      .get();
    if (matchingSessions.size !== 1) {
      return checkInFailure("QR Code tidak valid atau tidak ditemukan di sistem studio.");
    }

    const sessionId = matchingSessions.docs[0].id;
    const sessionRef = firestore.collection("sessions").doc(sessionId);
    const memberRef = firestore.collection("members").doc(uid);
    const attendanceRef = firestore
      .collection("attendance")
      .doc(`qr-${encodeURIComponent(sessionId)}-${uid}`);

    const result = await firestore.runTransaction(async (transaction) => {
      const [sessionSnapshot, memberSnapshot, existingAttendance] = await Promise.all([
        transaction.get(sessionRef),
        transaction.get(memberRef),
        transaction.get(attendanceRef),
      ]);

      if (!sessionSnapshot.exists) {
        return { success: false as const, message: "Sesi kelas tidak ditemukan." };
      }
      const session = { id: sessionSnapshot.id, ...sessionSnapshot.data() } as DailyClassSession;

      if (session.status === "cancelled") {
        return {
          success: false as const,
          message: `Sesi ini telah dibatalkan (${session.cancelReason || "Tutor berhalangan"}). Tidak dapat melakukan absensi.`,
        };
      }
      if (!session.qrCodeActive) {
        return {
          success: false as const,
          message: "QR Code sesi ini belum dibuka atau telah ditutup oleh instruktur/admin.",
        };
      }
      if (token !== session.qrCodeToken || !isSecureQrToken(session.qrCodeToken)) {
        return {
          success: false as const,
          message: "QR Code tidak valid atau sudah diperbarui.",
        };
      }
      if (!isWithinScheduledClassTime(session, new Date())) {
        return {
          success: false as const,
          message: `Absensi hanya dapat dilakukan pada tanggal dan jam kelas (${session.timeRange} waktu studio).`,
        };
      }
      if (!memberSnapshot.exists) {
        return { success: false as const, message: "Data member tidak ditemukan." };
      }
      if (existingAttendance.exists) {
        return {
          success: false as const,
          message: "Anda sudah melakukan absensi untuk sesi ini. Absensi ganda tidak diperbolehkan.",
        };
      }

      const member = { id: memberSnapshot.id, ...memberSnapshot.data() } as Member;
      if (member.archivedAt) {
        return { success: false as const, message: "Akun member ini sudah diarsipkan." };
      }
      if (member.status !== "active") {
        return {
          success: false as const,
          message: `Membership Anda berstatus ${member.status}. Silakan hubungi admin untuk aktivasi kembali.`,
        };
      }
      const today = getStudioDate();
      if (member.membershipValidUntil < today) {
        return {
          success: false as const,
          message: `Masa berlaku membership Anda telah berakhir pada ${member.membershipValidUntil}. Silakan lakukan perpanjangan.`,
        };
      }

      const { eligible: availableCompensation, expiredCount } =
        await getAvailableCompensation(transaction, firestore, member.id, today);
      let quotaType: "reguler" | "kompensasi";
      let remainingRegular = Number.isFinite(member.regularQuota)
        ? Math.max(0, Math.floor(member.regularQuota))
        : 0;
      let remainingCompensation = Number.isFinite(member.compensationQuota)
        ? Math.max(0, Math.floor(member.compensationQuota) - expiredCount)
        : 0;
      let compensationRecord: CompensationRecord | undefined;

      if (remainingRegular > 0) {
        quotaType = "reguler";
        remainingRegular -= 1;
      } else if (remainingCompensation > 0 && availableCompensation.length > 0) {
        quotaType = "kompensasi";
        remainingCompensation -= 1;

        const compensationDocument = availableCompensation[0];
        const usedAt = new Date().toISOString();
        transaction.update(compensationDocument.ref, {
          status: "used",
          usedAt,
          usedInSessionId: session.id,
        });
        compensationRecord = {
          id: compensationDocument.id,
          ...compensationDocument.data(),
          status: "used",
          usedAt,
          usedInSessionId: session.id,
        } as CompensationRecord;
      } else {
        if (expiredCount > 0) {
          transaction.update(memberRef, { compensationQuota: remainingCompensation });
        }
        return {
          success: false as const,
          message:
            remainingCompensation > 0
              ? "Catatan kompensasi yang masih berlaku tidak ditemukan. Hubungi admin untuk memeriksa kuota."
              : "Kuota kelas reguler dan kompensasi Anda telah habis. Silakan hubungi admin.",
        };
      }

      const checkedInAt = new Date().toISOString();
      const attendance: AttendanceRecord = {
        id: attendanceRef.id,
        sessionId: session.id,
        sessionDate: session.date,
        sessionType: session.sessionType,
        className: session.className,
        tutorName: session.tutorName,
        memberId: member.id,
        memberName: member.name,
        memberEmail: member.email,
        checkInTime: checkedInAt,
        quotaTypeUsed: quotaType,
        verifiedBy: "qr_scanner",
      };
      const updatedMember: Member = {
        ...member,
        regularQuota: remainingRegular,
        compensationQuota: remainingCompensation,
        status:
          remainingRegular === 0 && remainingCompensation === 0 ? "expired" : member.status,
        totalAttended: member.totalAttended + 1,
      };

      transaction.update(memberRef, {
        regularQuota: remainingRegular,
        compensationQuota: remainingCompensation,
        ...(updatedMember.status === "expired" ? { status: "expired" } : {}),
        totalAttended: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.create(attendanceRef, {
        ...attendance,
        createdAt: FieldValue.serverTimestamp(),
      });
      const audit = prepareAuditLog(
        firestore,
        { uid, email: member.email, role: "member" },
        {
          action: "attendance.qr",
          entityType: "attendance",
          entityId: attendanceRef.id,
          summary: `${member.name} melakukan absensi QR pada kelas ${session.className}.`,
        }
      );
      transaction.create(audit.ref, audit.data);

      return {
        success: true as const,
        message:
          updatedMember.status === "expired"
            ? `Absensi berhasil. Kuota ${quotaType} terakhir terpakai dan membership Anda berakhir. Hubungi admin untuk perpanjangan.`
            : `Absensi berhasil dicatat! Kuota ${quotaType} Anda terpotong 1.`,
        quotaUsed: quotaType,
        remainingRegular,
        remainingCompensation,
        member: updatedMember,
        attendance,
        compensationRecord,
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not check in member by QR:", error);
    return NextResponse.json({ error: "Absensi gagal disimpan ke server." }, { status: 503 });
  }
}
