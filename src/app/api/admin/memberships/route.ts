import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import { FirebaseAdminConfigurationError, getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { prepareAuditLog } from "@/lib/firebase-audit";
import { getStudioDate, isValidIsoDate } from "@/lib/studio-date";
import type { Member, MembershipHistoryRecord, PaymentRecord } from "@/types/yoga";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function dateAfterMonths(baseDate: string, months: number): string {
  const [year, month, day] = baseDate.split("-").map(Number);
  const targetMonth = month - 1 + months;
  const targetYear = year + Math.floor(targetMonth / 12);
  const normalizedMonth = targetMonth % 12;
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(targetYear, normalizedMonth, Math.min(day, lastDay)))
    .toISOString()
    .slice(0, 10);
}

export async function GET(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin" && user.role !== "member") {
    return NextResponse.json({ error: "Akses tidak tersedia untuk peran ini." }, { status: 403 });
  }

  const requestedMemberId = new URL(request.url).searchParams.get("memberId");
  if (user.role === "member" && requestedMemberId && requestedMemberId !== user.uid) {
    return NextResponse.json({ error: "Riwayat hanya dapat dilihat oleh pemilik akun." }, { status: 403 });
  }
  const memberId = user.role === "member" ? user.uid : requestedMemberId;

  try {
    const firestore = getFirebaseAdminFirestore();
    let paymentsQuery = firestore.collection("payments").limit(2001);
    let historyQuery = firestore.collection("membership_history").limit(2001);
    if (memberId) {
      paymentsQuery = firestore.collection("payments").where("memberId", "==", memberId).limit(2001);
      historyQuery = firestore
        .collection("membership_history")
        .where("memberId", "==", memberId)
        .limit(2001);
    }

    const [paymentSnapshot, historySnapshot] = await Promise.all([
      paymentsQuery.get(),
      historyQuery.get(),
    ]);
    const payments = paymentSnapshot.docs
      .slice(0, 2000)
      .map((document) => ({ id: document.id, ...document.data() }) as PaymentRecord)
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
    const history = historySnapshot.docs
      .slice(0, 2000)
      .map((document) => ({ id: document.id, ...document.data() }) as MembershipHistoryRecord)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json(
      {
        payments,
        history,
        truncated: paymentSnapshot.size > 2000 || historySnapshot.size > 2000,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not load membership history:", error);
    return NextResponse.json({ error: "Riwayat membership gagal dimuat dari server." }, { status: 503 });
  }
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

  if (!isRecord(payload) || typeof payload.memberId !== "string" || !payload.memberId.trim()) {
    return NextResponse.json({ error: "Member tidak valid." }, { status: 400 });
  }
  const memberId = payload.memberId.trim();
  const isRenewal = payload.action === "renew";
  const isPayment = payload.action === "payment";
  if (!isRenewal && !isPayment) {
    return NextResponse.json({ error: "Jenis transaksi tidak valid." }, { status: 400 });
  }

  const monthsAdded = isRenewal ? payload.monthsAdded : payload.monthsAdded ?? 0;
  if (
    typeof monthsAdded !== "number" ||
    !Number.isInteger(monthsAdded) ||
    monthsAdded < (isRenewal ? 1 : 0) ||
    monthsAdded > 24
  ) {
    return NextResponse.json({ error: "Durasi perpanjangan tidak valid." }, { status: 400 });
  }

  const paymentDate = payload.paymentDate;
  const paymentMethod = payload.paymentMethod;
  const amount = payload.amount;
  if (
    payload.notes !== undefined &&
    (typeof payload.notes !== "string" || payload.notes.length > 500)
  ) {
    return NextResponse.json({ error: "Catatan pembayaran tidak valid." }, { status: 400 });
  }
  const notes = typeof payload.notes === "string" ? payload.notes.trim() : "";
  if (
    isPayment &&
    (typeof amount !== "number" ||
      !Number.isSafeInteger(amount) ||
      amount < 1 ||
      amount > 10_000_000_000 ||
      (paymentMethod !== "cash" && paymentMethod !== "transfer" && paymentMethod !== "other") ||
      typeof paymentDate !== "string" ||
      !isValidIsoDate(paymentDate))
  ) {
    return NextResponse.json({ error: "Detail pembayaran tidak valid." }, { status: 400 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const memberRef = firestore.collection("members").doc(memberId);
    const historyRef = firestore.collection("membership_history").doc();
    const paymentRef = isPayment ? firestore.collection("payments").doc() : null;
    const now = new Date().toISOString();
    const today = getStudioDate();
    const result = await firestore.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(memberRef);
      if (!snapshot.exists) return { error: "Member tidak ditemukan." as const, status: 404 };
      const member = { id: snapshot.id, ...snapshot.data() } as Member;
      if (member.archivedAt) {
        return { error: "Member yang diarsipkan tidak dapat diperpanjang." as const, status: 409 };
      }

      const previousValidUntil = member.membershipValidUntil;
      const baseDate =
        isValidIsoDate(previousValidUntil) && previousValidUntil > today
          ? previousValidUntil
          : today;
      const newValidUntil =
        monthsAdded > 0 ? dateAfterMonths(baseDate, monthsAdded) : previousValidUntil;
      if (monthsAdded > 0) {
        transaction.update(memberRef, {
          membershipValidUntil: newValidUntil,
          status: "active",
          regularQuota: 10,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      const history: Omit<MembershipHistoryRecord, "id"> = {
        memberId,
        memberName: member.name,
        action: monthsAdded > 0 ? "renewal" : "payment",
        previousValidUntil,
        ...(monthsAdded > 0 ? { newValidUntil, monthsAdded } : {}),
        ...(isPayment
          ? {
              amount: amount as number,
              paymentMethod: paymentMethod as PaymentRecord["paymentMethod"],
              paymentDate: paymentDate as string,
              notes,
            }
          : {}),
        createdAt: now,
        createdBy: user.email ?? user.uid,
      };
      transaction.create(historyRef, history);

      let payment: PaymentRecord | undefined;
      if (isPayment && paymentRef) {
        payment = {
          id: paymentRef.id,
          memberId,
          memberName: member.name,
          amount: amount as number,
          paymentMethod: paymentMethod as PaymentRecord["paymentMethod"],
          paymentDate: paymentDate as string,
          notes,
          createdAt: now,
          createdBy: user.email ?? user.uid,
        };
        transaction.create(paymentRef, payment);
      }

      const audit = prepareAuditLog(firestore, user, {
        action: isPayment ? "membership.payment.recorded" : "membership.renewed",
        entityType: "member",
        entityId: memberId,
        summary: isPayment
          ? `Pembayaran ${member.name} dicatat${monthsAdded > 0 ? ` dan membership diperpanjang ${monthsAdded} bulan` : ""}.`
          : `Membership ${member.name} diperpanjang ${monthsAdded} bulan sampai ${newValidUntil}.`,
      });
      transaction.create(audit.ref, audit.data);

      return {
        member:
          monthsAdded > 0
            ? {
                ...member,
                status: "active" as const,
                membershipValidUntil: newValidUntil,
                regularQuota: 10,
              }
            : member,
        history: { ...history, id: historyRef.id },
        payment,
      };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not save membership record:", error);
    return NextResponse.json({ error: "Transaksi membership gagal disimpan." }, { status: 503 });
  }
}
