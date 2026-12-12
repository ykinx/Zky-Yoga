import { NextResponse } from "next/server";
import { type DocumentData, type Query } from "firebase-admin/firestore";
import { FirebaseAdminConfigurationError, getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import { isValidIsoDate } from "@/lib/studio-date";
import type { AttendanceRecord } from "@/types/yoga";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Akses hanya tersedia untuk admin." }, { status: 403 });
  }

  const url = new URL(request.url);
  const startDate = url.searchParams.get("startDate");
  const endDate = url.searchParams.get("endDate");
  if (
    (startDate && !isValidIsoDate(startDate)) ||
    (endDate && !isValidIsoDate(endDate)) ||
    (startDate && endDate && startDate > endDate)
  ) {
    return NextResponse.json({ error: "Rentang tanggal laporan tidak valid." }, { status: 400 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    let query: Query<DocumentData> = firestore.collection("attendance");
    if (startDate) query = query.where("sessionDate", ">=", startDate);
    if (endDate) query = query.where("sessionDate", "<=", endDate);

    const snapshot = await query.orderBy("sessionDate", "desc").limit(5001).get();
    const records = snapshot.docs.slice(0, 5000).map(
      (document) => ({ id: document.id, ...document.data() }) as AttendanceRecord
    );
    return NextResponse.json(
      { records, truncated: snapshot.size > 5000 },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not fetch attendance report:", error);
    return NextResponse.json({ error: "Laporan kehadiran gagal dimuat dari server." }, { status: 503 });
  }
}
