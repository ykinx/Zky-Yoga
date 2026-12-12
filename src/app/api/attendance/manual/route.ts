import { NextResponse } from "next/server";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
} from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { getAvailableCompensation } from "@/lib/firebase-compensation";
import { prepareAuditLog } from "@/lib/firebase-audit";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";
import { getStudioDate } from "@/lib/studio-date";
import type {
  AttendanceRecord,
  CompensationRecord,
  DailyClassSession,
  Member,
} from "@/types/yoga";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) {
    return NextResponse.json({ error: "Token autentikasi tidak ditemukan." }, { status: 401 });
  }

  let uid: string;
  let email: string | undefined;
  let role: "admin" | "tutor";
  try {
    const decodedToken = await getFirebaseAdminAuth().verifyIdToken(idToken);
    if (decodedToken.role !== "admin" && decodedToken.role !== "tutor") {
      return NextResponse.json({ error: "Akses hanya tersedia untuk admin atau tutor." }, { status: 403 });
    }
    uid = decodedToken.uid;
    email = decodedToken.email;
    role = decodedToken.role;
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
    typeof payload.sessionId !== "string" ||
    !payload.sessionId ||
    typeof payload.memberId !== "string" ||
    !payload.memberId
  ) {
    return NextResponse.json({ error: "Data absensi manual tidak valid." }, { status: 400 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const tutorProfile =
      role === "tutor" && email ? await getFirebaseTutorProfile(uid, email) : null;
    if (role === "tutor" && !tutorProfile) {
      return NextResponse.json({ error: "Profil tutor tidak ditemukan." }, { status: 404 });
    }

    const sessionRef = firestore.collection("sessions").doc(payload.sessionId);
    const memberRef = firestore.collection("members").doc(payload.memberId);
    const attendanceRef = firestore
      .collection("attendance")
      .doc(`manual-${encodeURIComponent(payload.sessionId)}-${encodeURIComponent(payload.memberId)}`);

    const result = await firestore.runTransaction(async (transaction) => {
      const [sessionSnapshot, memberSnapshot, attendanceSnapshot] =
        await Promise.all([
          transaction.get(sessionRef),
          transaction.get(memberRef),
          transaction.get(
            firestore.collection("attendance").where("sessionId", "==", payload.sessionId)
          ),
        ]);

      if (!sessionSnapshot.exists) {
        return { success: false as const, message: "Sesi kelas tidak ditemukan." };
      }
      if (!memberSnapshot.exists) {
        return { success: false as const, message: "Data member tidak ditemukan." };
      }
      if (attendanceSnapshot.docs.some((document) => document.data().memberId === payload.memberId)) {
        return { success: false as const, message: "Member ini sudah tercatat hadir pada sesi ini." };
      }

      const session = { id: sessionSnapshot.id, ...sessionSnapshot.data() } as DailyClassSession;
      if (session.status === "cancelled") {
        return { success: false as const, message: "Sesi yang dibatalkan tidak dapat mencatat kehadiran." };
      }
      if (role === "tutor" && session.tutorId !== tutorProfile?.id) {
        return { success: false as const, message: "Tutor hanya dapat mencatat kehadiran untuk sesi miliknya." };
      }

      const member = { id: memberSnapshot.id, ...memberSnapshot.data() } as Member;
      if (member.archivedAt) {
        return { success: false as const, message: "Akun member ini sudah diarsipkan." };
      }
      if (member.status !== "active") {
        return {
          success: false as const,
          message: `Membership member berstatus ${member.status}. Aktifkan kembali sebelum mencatat absensi.`,
        };
      }
      const today = getStudioDate();
      if (member.membershipValidUntil < today) {
        return {
          success: false as const,
          message: `Membership member berakhir pada ${member.membershipValidUntil}. Perpanjang membership sebelum mencatat absensi.`,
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
      let usedCompensation: CompensationRecord | undefined;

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
        usedCompensation = {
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
              : "Sisa kuota member ini sudah 0.",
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
        verifiedBy: role === "admin" ? "manual_admin" : "manual_tutor",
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
      const audit = prepareAuditLog(firestore, { uid, email, role }, {
        action: "attendance.manual",
        entityType: "attendance",
        entityId: attendanceRef.id,
        summary: `${role === "admin" ? "Admin" : "Tutor"} mencatat kehadiran ${member.name} pada kelas ${session.className}.`,
      });
      transaction.create(audit.ref, audit.data);

      return {
        success: true as const,
        message:
          updatedMember.status === "expired"
            ? `Absensi berhasil. Kuota ${quotaType} terakhir terpakai dan membership berakhir. Admin perlu memperpanjang membership sebelum absensi berikutnya.`
            : `Absensi manual berhasil dicatat. Kuota ${quotaType} terpotong 1.`,
        quotaUsed: quotaType,
        remainingRegular,
        remainingCompensation,
        member: updatedMember,
        attendance,
        compensationRecord: usedCompensation,
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not record manual attendance:", error);
    return NextResponse.json({ error: "Absensi manual gagal disimpan ke server." }, { status: 503 });
  }
}
