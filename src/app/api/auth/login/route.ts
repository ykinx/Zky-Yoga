// src/app/api/auth/login/route.ts
// API route untuk memverifikasi ID token Firebase dari klien
// Digunakan opsional (jika ingin set  session cookie server-side)

import { NextResponse } from "next/server";
import {
  getFirebaseAdminAuth,
  FirebaseAdminConfigurationError,
} from "@/lib/firebase-admin";
import { ensureFirebaseMemberProfile } from "@/lib/firebase-member-profile";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const { idToken } = payload as { idToken?: unknown };

  if (typeof idToken !== "string" || !idToken) {
    return NextResponse.json({ error: "ID token tidak ditemukan." }, { status: 400 });
  }

  try {
    const auth = getFirebaseAdminAuth();
    const decoded = await auth.verifyIdToken(idToken);

    const role = decoded.role as string | undefined;
    const uid = decoded.uid;
    const email = decoded.email;

    if (!role) {
      return NextResponse.json(
        { error: "Akun tidak memiliki peran yang valid. Hubungi Admin." },
        { status: 403 }
      );
    }

    if (role === "member") {
      if (typeof email !== "string" || !email) {
        return NextResponse.json({ error: "Akun member tidak memiliki email yang valid." }, { status: 400 });
      }

      try {
        const member = await ensureFirebaseMemberProfile(
          uid,
          email,
          typeof decoded.name === "string" ? decoded.name : email.split("@")[0]
        );
        if (member.archivedAt) {
          return NextResponse.json({ error: "Akun member ini sudah diarsipkan." }, { status: 403 });
        }
        return NextResponse.json({ uid, email, role, profileId: member.id, member }, { status: 200 });
      } catch (error) {
        const code = (error as { code?: string | number }).code;
        const detail = error instanceof Error ? error.message : "Unknown Firestore error";
        console.error("Firebase member profile provisioning failed", code ?? "unknown", detail);
        if (code === 7 || code === "7" || code === "permission-denied") {
          if (detail.toLowerCase().includes("cloud firestore api has not been used")) {
            return NextResponse.json(
              {
                error:
                  "Cloud Firestore API belum aktif di project zky-yoga. Aktifkan API tersebut di Google Cloud Console, tunggu beberapa menit, lalu coba lagi.",
              },
              { status: 503 }
            );
          }
          return NextResponse.json(
            {
              error:
                "Service account tidak memiliki izin Firestore. Pastikan Cloud Datastore User diberikan pada principal dan project yang benar, serta Cloud Firestore API aktif.",
            },
            { status: 503 }
          );
        }
        return NextResponse.json(
          { error: "Profil member belum dapat disiapkan. Periksa konfigurasi Firestore server." },
          { status: 503 }
        );
      }
    }

    if (role === "tutor") {
      if (typeof email !== "string" || !email) {
        return NextResponse.json({ error: "Akun tutor tidak memiliki email yang valid." }, { status: 400 });
      }

      try {
        const tutor = await getFirebaseTutorProfile(
          uid,
          email,
          typeof decoded.name === "string" ? decoded.name : undefined
        );
        if (!tutor) {
          return NextResponse.json(
            { error: "Profil tutor belum tersedia. Pastikan dokumen ada di koleksi tutors." },
            { status: 404 }
          );
        }
        if (tutor.active === false) {
          return NextResponse.json({ error: "Akun tutor sedang dinonaktifkan. Hubungi admin." }, { status: 403 });
        }

        return NextResponse.json({ uid, email, role, profileId: tutor.id, tutor }, { status: 200 });
      } catch (error) {
        if (error instanceof FirebaseAdminConfigurationError) {
          return NextResponse.json(
            { error: "Server belum dikonfigurasi untuk Firestore." },
            { status: 503 }
          );
        }
        console.error("Firebase tutor profile lookup failed:", error);
        return NextResponse.json({ error: "Profil tutor gagal dimuat dari Firestore." }, { status: 503 });
      }
    }

    return NextResponse.json({ uid, email, role }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi Firebase. Isi FIREBASE_* di .env.local." },
        { status: 503 }
      );
    }

    console.error("Token verification failed:", (error as Error).message);
    return NextResponse.json({ error: "Token tidak valid atau sudah kedaluwarsa." }, { status: 401 });
  }
}
