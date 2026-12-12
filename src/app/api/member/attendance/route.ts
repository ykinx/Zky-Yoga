import { NextResponse } from "next/server";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
} from "@/lib/firebase-admin";
import type { AttendanceRecord } from "@/types/yoga";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) {
    return NextResponse.json({ error: "Token autentikasi tidak ditemukan." }, { status: 401 });
  }

  let memberId: string;
  try {
    const decodedToken = await getFirebaseAdminAuth().verifyIdToken(idToken);
    if (decodedToken.role !== "member") {
      return NextResponse.json({ error: "Akses hanya tersedia untuk member." }, { status: 403 });
    }
    memberId = decodedToken.uid;
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firebase Authentication." },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Token tidak valid atau sudah kedaluwarsa." }, { status: 401 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    const memberSnapshot = await firestore.collection("members").doc(memberId).get();
    if (!memberSnapshot.exists || memberSnapshot.data()?.archivedAt) {
      return NextResponse.json({ error: "Akun member ini sudah tidak aktif." }, { status: 403 });
    }

    const snapshot = await firestore
      .collection("attendance")
      .where("memberId", "==", memberId)
      .get();
    const records = snapshot.docs
      .map((document) => ({ id: document.id, ...document.data() }) as AttendanceRecord)
      .sort((a, b) => b.checkInTime.localeCompare(a.checkInTime));

    return NextResponse.json({ records }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not fetch member attendance:", error);
    return NextResponse.json({ error: "Riwayat kehadiran gagal dimuat dari server." }, { status: 503 });
  }
}
