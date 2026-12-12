import { NextResponse } from "next/server";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
} from "@/lib/firebase-admin";
import { ensureFirebaseMemberProfile } from "@/lib/firebase-member-profile";

export const runtime = "nodejs";

interface RegistrationInput {
  name?: unknown;
  username?: unknown;
  email?: unknown;
  password?: unknown;
}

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

  const input = payload as RegistrationInput;

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const username = typeof input.username === "string" ? input.username.trim().toLowerCase() : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (name.length < 2 || name.length > 100) {
    return NextResponse.json({ error: "Nama harus terdiri dari 2 sampai 100 karakter." }, { status: 400 });
  }

  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    return NextResponse.json(
      { error: "Username harus 3-30 karakter dan hanya berisi huruf, angka, titik, garis bawah, atau tanda hubung." },
      { status: 400 }
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Format email tidak valid." }, { status: 400 });
  }

  if (password.length < 8 || password.length > 128) {
    return NextResponse.json({ error: "Password harus terdiri dari 8 sampai 128 karakter." }, { status: 400 });
  }

  try {
    const auth = getFirebaseAdminAuth();
    const user = await auth.createUser({ email, password, displayName: name });

    try {
      await auth.setCustomUserClaims(user.uid, { role: "member", username });
      await ensureFirebaseMemberProfile(user.uid, email, name);
    } catch (error) {
      await auth.deleteUser(user.uid);
      throw error;
    }

    return NextResponse.json({ uid: user.uid }, { status: 201 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        {
          error:
            "Server belum dikonfigurasi untuk Firebase Authentication. Atur FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, dan FIREBASE_PRIVATE_KEY.",
        },
        { status: 503 }
      );
    }

    const authErrorCode = (error as { code?: string | number }).code;
    if (authErrorCode === 7 || authErrorCode === "7" || authErrorCode === "permission-denied") {
      const detail = error instanceof Error ? error.message : "Unknown Firestore error";
      console.error("Firebase member profile creation failed", authErrorCode, detail);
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
    if (authErrorCode === "app/invalid-credential") {
      return NextResponse.json(
        {
          error:
            "Kredensial Firebase Admin tidak valid. Periksa FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, dan FIREBASE_PRIVATE_KEY pada konfigurasi server.",
        },
        { status: 503 }
      );
    }
    if (authErrorCode === "auth/configuration-not-found") {
      return NextResponse.json(
        {
          error:
            "Firebase Authentication belum dikonfigurasi untuk project ini. Aktifkan Firebase Authentication dan metode Email/Password di Firebase Console.",
        },
        { status: 503 }
      );
    }
    if (authErrorCode === "auth/email-already-exists") {
      return NextResponse.json({ error: "Email sudah digunakan." }, { status: 409 });
    }
    if (authErrorCode === "auth/invalid-email") {
      return NextResponse.json({ error: "Format email tidak valid." }, { status: 400 });
    }
    if (authErrorCode === "auth/invalid-password") {
      return NextResponse.json({ error: "Password tidak memenuhi persyaratan Firebase." }, { status: 400 });
    }

    console.error("Firebase member registration failed", authErrorCode ?? "unknown");
    return NextResponse.json({ error: "Akun gagal dibuat. Silakan coba kembali." }, { status: 500 });
  }
}