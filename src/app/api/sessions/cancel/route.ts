import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import { prepareAuditLog } from "@/lib/firebase-audit";
import { FirebaseAdminConfigurationError, getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";
import { getStudioDate } from "@/lib/studio-date";
import type { CompensationRecord, DailyClassSession, Member } from "@/types/yoga";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role === "member") {
    return NextResponse.json({ error: "Member tidak dapat membatalkan sesi." }, { status: 403 });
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
    !payload.sessionId.trim() ||
    typeof payload.reason !== "string" ||
    !payload.reason.trim() ||
    payload.reason.trim().length > 500
  ) {
    return NextResponse.json(
      { error: "ID sesi dan alasan pembatalan wajib diisi (maksimal 500 karakter)." },
      { status: 400 }
    );
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const sessionId = payload.sessionId.trim();
    if (sessionId.includes("/")) {
      return NextResponse.json({ error: "ID sesi tidak valid." }, { status: 400 });
    }
    let cancelledByName = user.email ?? "Admin Studio";
    let tutorProfileId: string | undefined;
    if (user.role === "tutor") {
      const tutor = user.email ? await getFirebaseTutorProfile(user.uid, user.email) : null;
      if (!tutor) {
        return NextResponse.json({ error: "Profil tutor tidak ditemukan." }, { status: 403 });
      }
      cancelledByName = tutor.name;
      tutorProfileId = tutor.id;
    }

    const sessionRef = firestore.collection("sessions").doc(sessionId);
    const now = new Date();
    const cancelledAt = now.toISOString();
    const grantedDate = getStudioDate(now);
    const expiry = new Date(`${grantedDate}T12:00:00.000Z`);
    expiry.setUTCDate(expiry.getUTCDate() + 60);
    const validUntil = expiry.toISOString().slice(0, 10);
    const reason = payload.reason.trim();

    const result = await firestore.runTransaction(async (transaction) => {
      const sessionSnapshot = await transaction.get(sessionRef);
      if (!sessionSnapshot.exists) {
        return { success: false as const, status: 404, error: "Sesi tidak ditemukan." };
      }
      const session = { id: sessionSnapshot.id, ...sessionSnapshot.data() } as DailyClassSession;
      if (user.role === "tutor" && session.tutorId !== tutorProfileId) {
        return { success: false as const, status: 403, error: "Tutor hanya dapat membatalkan sesinya sendiri." };
      }
      if (session.status === "cancelled") {
        return {
          success: true as const,
          alreadyCancelled: true,
          session,
          memberQuotas: [],
        };
      }
      if (session.status === "completed") {
        return { success: false as const, status: 409, error: "Sesi yang sudah selesai tidak dapat dibatalkan." };
      }

      const activeMembersSnapshot = await transaction.get(
        firestore.collection("members").where("status", "==", "active")
      );
      const activeMembers = activeMembersSnapshot.docs.filter(
        (document) => !document.data().archivedAt
      );
      if (activeMembers.length > 249) {
        return {
          success: false as const,
          status: 409,
          error: "Pembatalan otomatis dibatasi hingga 249 member aktif agar seluruh kompensasi tersimpan atomik. Hubungi pengelola untuk penanganan manual.",
        };
      }

      const cancelledSession: DailyClassSession = {
        ...session,
        status: "cancelled",
        qrCodeActive: false,
        cancelReason: reason,
        cancelledAt,
        cancelledBy: { role: user.role, name: cancelledByName },
      };
      transaction.update(sessionRef, {
        status: "cancelled",
        qrCodeActive: false,
        cancelReason: reason,
        cancelledAt,
        cancelledBy: cancelledSession.cancelledBy,
      });

      const memberQuotas: Array<{ id: string; compensationQuota: number }> = [];
      activeMembers.forEach((document) => {
        const member = document.data() as Member;
        const compensationQuota = Number.isFinite(member.compensationQuota)
          ? Math.max(0, Math.floor(member.compensationQuota)) + 1
          : 1;
        const recordRef = firestore.collection("compensation").doc();
        const record: CompensationRecord = {
          id: recordRef.id,
          memberId: document.id,
          sessionId: session.id,
          className: session.className,
          sourceReason: reason,
          quotaGranted: 1,
          grantedDate,
          validUntil,
          status: "available",
        };
        transaction.update(document.ref, {
          compensationQuota,
          updatedAt: FieldValue.serverTimestamp(),
        });
        transaction.create(recordRef, record);
        memberQuotas.push({
          id: document.id,
          compensationQuota,
        });
      });

      const audit = prepareAuditLog(firestore, user, {
        action: "session.cancelled",
        entityType: "session",
        entityId: session.id,
        summary: `Sesi ${session.className} pada ${session.date} dibatalkan. Alasan: ${reason}. ${activeMembers.length} member aktif menerima kompensasi hingga ${validUntil}.`,
      });
      transaction.create(audit.ref, audit.data);

      return {
        success: true as const,
        alreadyCancelled: false,
        session: cancelledSession,
        memberQuotas,
      };
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firebase Authentication atau Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not cancel class session:", error);
    return NextResponse.json({ error: "Pembatalan sesi gagal disimpan." }, { status: 503 });
  }
}
