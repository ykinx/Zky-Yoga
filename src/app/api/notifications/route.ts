import { NextResponse } from "next/server";
import { FirebaseAdminConfigurationError, getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";
import { getStudioDate } from "@/lib/studio-date";
import type { AppNotification, CompensationRecord, DailyClassSession, Member } from "@/types/yoga";

export const runtime = "nodejs";

function daysUntil(date: string, today: string): number {
  return Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

function timestampOrNow(value: unknown, now: string): string {
  if (typeof value !== "string") return now;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? now : parsed.toISOString();
}

export async function GET(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;

  try {
    const firestore = getFirebaseAdminFirestore();
    const today = getStudioDate();
    const now = new Date().toISOString();
    const notifications: AppNotification[] = [];

    if (user.role === "member") {
      const memberSnapshot = await firestore.collection("members").doc(user.uid).get();
      if (!memberSnapshot.exists || memberSnapshot.data()?.archivedAt) {
        return NextResponse.json({ error: "Profil member tidak aktif." }, { status: 403 });
      }

      const member = memberSnapshot.data() as Member;
      const daysToExpiry = daysUntil(member.membershipValidUntil, today);
      if (daysToExpiry >= 0 && daysToExpiry <= 7) {
        notifications.push({
          id: `membership-${user.uid}-${member.membershipValidUntil}`,
          title: "Membership hampir berakhir",
          message: `Membership Anda berlaku sampai ${member.membershipValidUntil}. Hubungi admin untuk perpanjangan.`,
          level: "warning",
          createdAt: now,
        });
      }
      if (member.regularQuota + member.compensationQuota <= 2) {
        notifications.push({
          id: `quota-${user.uid}-${member.regularQuota}-${member.compensationQuota}`,
          title: "Kuota kelas hampir habis",
          message: `Sisa kuota Anda ${member.regularQuota + member.compensationQuota} kelas.`,
          level: "warning",
          createdAt: now,
        });
      }

      const [compensationSnapshot, cancelledSessionsSnapshot, upcomingSessionsSnapshot] = await Promise.all([
        firestore.collection("compensation").where("memberId", "==", user.uid).get(),
        firestore
          .collection("sessions")
          .where("status", "==", "cancelled")
          .limit(30)
          .get(),
        firestore.collection("sessions").where("date", ">=", today).limit(100).get(),
      ]);
      const compensationRecords = compensationSnapshot.docs.map(
        (document) => ({ id: document.id, ...document.data() }) as CompensationRecord
      );
      compensationRecords
        .filter(
          (record) =>
            record.status === "available" &&
            typeof record.validUntil === "string" &&
            daysUntil(record.validUntil, today) >= 0 &&
            daysUntil(record.validUntil, today) <= 7
        )
        .sort((a, b) => a.validUntil.localeCompare(b.validUntil))
        .slice(0, 10)
        .forEach((record) => {
          const days = daysUntil(record.validUntil, today);
          notifications.push({
            id: `compensation-expiring-${record.id}`,
            title: "Kompensasi segera kedaluwarsa",
            message: `Kompensasi untuk ${record.className} berlaku sampai ${record.validUntil}.`,
            level: "warning",
            createdAt: timestampOrNow(record.grantedDate, now),
          });
        });

      upcomingSessionsSnapshot.docs
        .map((document) => ({ id: document.id, ...document.data() }) as DailyClassSession)
        .filter((session) => {
          const days = daysUntil(session.date, today);
          return (
            days >= 0 &&
            days <= 3 &&
            session.status !== "cancelled" &&
            session.status !== "completed"
          );
        })
        .slice(0, 5)
        .forEach((session) => {
          notifications.push({
            id: `upcoming-class-${session.id}`,
            title: "Kelas studio mendatang",
            message: `${session.className} (${session.sessionType}) dijadwalkan ${session.date} pukul ${session.timeRange}.`,
            level: "info",
            createdAt: now,
          });
        });

      cancelledSessionsSnapshot.docs.forEach((document) => {
        const session = document.data() as DailyClassSession;
        const days = daysUntil(session.date, today);
        if (Math.abs(days) <= 30) {
          notifications.push({
            id: `cancelled-session-${document.id}`,
            title: "Kelas dibatalkan",
            message: `${session.className} pada ${session.date} dibatalkan. Silakan hubungi admin terkait kompensasi.`,
            level: "warning",
            createdAt: timestampOrNow(session.cancelledAt, now),
          });
        }
      });
    } else if (user.role === "admin") {
      const [membersSnapshot, sessionsSnapshot] = await Promise.all([
        firestore.collection("members").limit(5000).get(),
        firestore
          .collection("sessions")
          .where("status", "==", "cancelled")
          .limit(30)
          .get(),
      ]);
      const expiringMembers: Member[] = [];
      const lowQuotaMembers: Member[] = [];
      membersSnapshot.docs.forEach((document) => {
        const member = document.data() as Member;
        if (member.archivedAt || member.status !== "active") return;
        const days = daysUntil(member.membershipValidUntil, today);
        if (days >= 0 && days <= 7) expiringMembers.push({ ...member, id: document.id });
        if (member.regularQuota + member.compensationQuota <= 2) {
          lowQuotaMembers.push({ ...member, id: document.id });
        }
      });

      if (expiringMembers.length) {
        notifications.push({
          id: "admin-expiring-members",
          title: "Membership segera berakhir",
          message: `${expiringMembers.length} member aktif memiliki membership yang berakhir dalam 7 hari.`,
          level: "warning",
          createdAt: now,
        });
      }
      if (lowQuotaMembers.length) {
        notifications.push({
          id: "admin-low-quota-members",
          title: "Kuota member hampir habis",
          message: `${lowQuotaMembers.length} member aktif memiliki sisa kuota maksimal 2 kelas.`,
          level: "info",
          createdAt: now,
        });
      }
      sessionsSnapshot.docs.forEach((document) => {
        const session = document.data() as DailyClassSession;
        notifications.push({
          id: `admin-cancelled-session-${document.id}`,
          title: "Sesi dibatalkan",
          message: `${session.className} pada ${session.date} dibatalkan; pastikan kompensasi sudah ditangani.`,
          level: "warning",
          createdAt: timestampOrNow(session.cancelledAt, now),
        });
      });
    } else {
      const tutor = user.email ? await getFirebaseTutorProfile(user.uid, user.email) : null;
      if (!tutor) {
        return NextResponse.json({ error: "Profil tutor tidak ditemukan." }, { status: 404 });
      }
        const sessionsSnapshot = await firestore
        .collection("sessions")
        .where("tutorId", "==", tutor.id)
          .limit(100)
        .get();
        sessionsSnapshot.docs.forEach((document) => {
          const session = document.data() as DailyClassSession;
          if (session.status === "cancelled") {
            notifications.push({
              id: `tutor-cancelled-session-${document.id}`,
              title: "Sesi mengajar dibatalkan",
              message: `${session.className} pada ${session.date} dibatalkan.`,
              level: "warning",
              createdAt: timestampOrNow(session.cancelledAt, now),
            });
          }
          const days = daysUntil(session.date, today);
          if (
            days >= 0 &&
            days <= 3 &&
            session.status !== "cancelled" &&
            session.status !== "completed"
          ) {
            notifications.push({
              id: `tutor-upcoming-session-${document.id}`,
              title: "Jadwal mengajar mendatang",
              message: `${session.className} (${session.sessionType}) dijadwalkan ${session.date} pukul ${session.timeRange}.`,
              level: "info",
              createdAt: now,
            });
          }
        });
    }

    notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return NextResponse.json(
      { notifications: notifications.slice(0, 30) },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not load notifications:", error);
    return NextResponse.json({ error: "Notifikasi gagal dimuat dari server." }, { status: 503 });
  }
}
