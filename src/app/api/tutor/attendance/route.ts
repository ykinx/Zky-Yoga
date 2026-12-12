import { NextResponse } from "next/server";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
} from "@/lib/firebase-admin";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";
import type { AttendanceRecord, DailyClassSession } from "@/types/yoga";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) {
    return NextResponse.json({ error: "Token autentikasi tidak ditemukan." }, { status: 401 });
  }

  let uid: string;
  let email: string | undefined;
  try {
    const decodedToken = await getFirebaseAdminAuth().verifyIdToken(idToken);
    if (decodedToken.role !== "tutor") {
      return NextResponse.json({ error: "Akses hanya tersedia untuk tutor." }, { status: 403 });
    }
    uid = decodedToken.uid;
    email = decodedToken.email;
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firebase Authentication." },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Token tidak valid atau sudah kedaluwarsa." }, { status: 401 });
  }

  const sessionId = new URL(request.url).searchParams.get("sessionId");

  try {
    const firestore = getFirebaseAdminFirestore();
    const tutorProfile = email ? await getFirebaseTutorProfile(uid, email) : null;
    if (!tutorProfile || tutorProfile.active === false) {
      return NextResponse.json({ error: "Profil tutor tidak aktif atau tidak ditemukan." }, { status: 403 });
    }

    if (!sessionId) {
      const sessionSnapshot = await firestore
        .collection("sessions")
        .where("tutorId", "==", tutorProfile.id)
        .get();
      const sessions = sessionSnapshot.docs.map(
        (document) => ({ id: document.id, ...document.data() }) as DailyClassSession
      );
      const sessionIds = sessions.map((session) => session.id);
      const records: AttendanceRecord[] = [];

      for (let offset = 0; offset < sessionIds.length; offset += 30) {
        const attendanceSnapshot = await firestore
          .collection("attendance")
          .where("sessionId", "in", sessionIds.slice(offset, offset + 30))
          .get();
        records.push(
          ...attendanceSnapshot.docs.map(
            (document) => ({ id: document.id, ...document.data() }) as AttendanceRecord
          )
        );
      }

      records.sort((a, b) => b.checkInTime.localeCompare(a.checkInTime));
      return NextResponse.json({ sessions, records }, { status: 200 });
    }

    const sessionSnapshot = await firestore.collection("sessions").doc(sessionId).get();
    if (!sessionSnapshot.exists) {
      return NextResponse.json({ error: "Sesi kelas tidak ditemukan." }, { status: 404 });
    }
    if (sessionSnapshot.data()?.tutorId !== tutorProfile.id) {
      return NextResponse.json(
        { error: "Tutor hanya dapat melihat kehadiran sesi miliknya sendiri." },
        { status: 403 }
      );
    }

    const attendanceSnapshot = await firestore
      .collection("attendance")
      .where("sessionId", "==", sessionId)
      .get();
    const records = attendanceSnapshot.docs
      .map((document) => ({ id: document.id, ...document.data() }) as AttendanceRecord)
      .sort((a, b) => b.checkInTime.localeCompare(a.checkInTime));

    return NextResponse.json({ records }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not fetch tutor session attendance:", error);
    return NextResponse.json({ error: "Data kehadiran sesi gagal dimuat." }, { status: 503 });
  }
}
