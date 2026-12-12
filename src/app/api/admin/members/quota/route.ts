import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { FirebaseAdminConfigurationError, getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import { prepareAuditLog } from "@/lib/firebase-audit";
import { getStudioDate } from "@/lib/studio-date";
import type { CompensationRecord, Member } from "@/types/yoga";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isQuotaDelta(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && Math.abs(value) <= 100;
}

export async function POST(request: Request) {
  const user = await authenticateApiRequest(request);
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
    typeof payload.id !== "string" ||
    !payload.id.trim() ||
    !isQuotaDelta(payload.regularDelta) ||
    !isQuotaDelta(payload.compensationDelta) ||
    (payload.regularDelta === 0 && payload.compensationDelta === 0) ||
    typeof payload.reason !== "string" ||
    !payload.reason.trim() ||
    payload.reason.trim().length > 500
  ) {
    return NextResponse.json(
      { error: "Perubahan kuota harus berisi delta yang valid dan alasan (maksimal 500 karakter)." },
      { status: 400 }
    );
  }

  const memberId = payload.id.trim();
  const regularDelta = payload.regularDelta;
  const compensationDelta = payload.compensationDelta;
  const reason = payload.reason.trim();

  try {
    const firestore = getFirebaseAdminFirestore();
    const memberRef = firestore.collection("members").doc(memberId);
    const result = await firestore.runTransaction(async (transaction) => {
      const [memberSnapshot, compensationSnapshot] = await Promise.all([
        transaction.get(memberRef),
        transaction.get(firestore.collection("compensation").where("memberId", "==", memberId)),
      ]);
      if (!memberSnapshot.exists) {
        return { success: false as const, message: "Member tidak ditemukan." };
      }

      const member = { id: memberSnapshot.id, ...memberSnapshot.data() } as Member;
      if (member.archivedAt) {
        return { success: false as const, message: "Member yang diarsipkan tidak dapat diubah kuotanya." };
      }
      const regularBefore = Number.isFinite(member.regularQuota)
        ? Math.max(0, Math.floor(member.regularQuota))
        : 0;
      const compensationBefore = Number.isFinite(member.compensationQuota)
        ? Math.max(0, Math.floor(member.compensationQuota))
        : 0;
      const regularQuota = Math.max(0, regularBefore + regularDelta);
      const compensationQuota = Math.max(0, compensationBefore + compensationDelta);
      const effectiveCompensationDelta = compensationQuota - compensationBefore;
      if (regularQuota === regularBefore && effectiveCompensationDelta === 0) {
        return { success: false as const, message: "Penyesuaian tidak mengubah sisa kuota." };
      }

      const now = new Date();
      const grantedDate = getStudioDate(now);
      const expiry = new Date(`${grantedDate}T12:00:00.000Z`);
      expiry.setUTCDate(expiry.getUTCDate() + 60);
      const validUntil = expiry.toISOString().slice(0, 10);
      const changedCompensation: CompensationRecord[] = [];

      if (effectiveCompensationDelta > 0) {
        for (let index = 0; index < effectiveCompensationDelta; index += 1) {
          const recordRef = firestore.collection("compensation").doc();
          const record: CompensationRecord = {
            id: recordRef.id,
            memberId: member.id,
            sessionId: `manual-adjustment-${recordRef.id}`,
            className: "Penyesuaian kuota manual",
            sourceReason: reason,
            quotaGranted: 1,
            grantedDate,
            validUntil,
            status: "available",
          };
          transaction.create(recordRef, record);
          changedCompensation.push(record);
        }
      } else if (effectiveCompensationDelta < 0) {
        const availableRecords = compensationSnapshot.docs
          .filter((document) => document.data().status === "available")
          .sort((a, b) =>
            String(a.data().validUntil ?? "").localeCompare(String(b.data().validUntil ?? ""))
          )
          .slice(0, Math.abs(effectiveCompensationDelta));
        availableRecords.forEach((document) => {
          transaction.update(document.ref, {
            status: "adjusted",
            adjustedAt: now.toISOString(),
            adjustmentReason: reason,
          });
          changedCompensation.push({
            id: document.id,
            ...document.data(),
            status: "adjusted",
            adjustedAt: now.toISOString(),
            adjustmentReason: reason,
          } as CompensationRecord);
        });
      }

      transaction.update(memberRef, {
        regularQuota,
        compensationQuota,
        updatedAt: FieldValue.serverTimestamp(),
      });
      const audit = prepareAuditLog(firestore, user, {
        action: "member.quota.adjusted",
        entityType: "member",
        entityId: member.id,
        summary: `Kuota ${member.name} disesuaikan. Reguler ${regularBefore}→${regularQuota}, kompensasi ${compensationBefore}→${compensationQuota}. Alasan: ${reason}`,
      });
      transaction.create(audit.ref, audit.data);

      return {
        success: true as const,
        member: { ...member, regularQuota, compensationQuota },
        compensationRecords: changedCompensation,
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
    console.error("Could not adjust member quota:", error);
    return NextResponse.json({ error: "Penyesuaian kuota gagal disimpan." }, { status: 503 });
  }
}
