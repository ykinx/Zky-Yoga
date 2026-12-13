import { NextResponse } from "next/server";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
} from "@/lib/firebase-admin";
import { ensureFirebaseMemberProfile } from "@/lib/firebase-member-profile";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";

export const runtime = "nodejs";

interface GoogleAuthInput {
  idToken?: unknown;
}

const isUserRole = (role: unknown): role is "admin" | "tutor" | "member" =>
  role === "admin" || role === "tutor" || role === "member";

function createGoogleUsername(uid: string): string {
  return `member-${uid.slice(-8).toLowerCase()}`;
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

  const { idToken } = payload as GoogleAuthInput;
  if (typeof idToken !== "string" || !idToken) {
    return NextResponse.json({ error: "ID token tidak ditemukan." }, { status: 400 });
  }

  try {
    const auth = getFirebaseAdminAuth();
    const decoded = await auth.verifyIdToken(idToken);

    if (decoded.firebase?.sign_in_provider !== "google.com") {
      return NextResponse.json(
        { error: "Gunakan akun Google untuk masuk melalui opsi ini." },
        { status: 403 }
      );
    }

    const user = await auth.getUser(decoded.uid);
    const role = user.customClaims?.role;
    if (isUserRole(role)) {
      return NextResponse.json({ role }, { status: 200 });
    }
    if (role !== undefined) {
      return NextResponse.json(
        { error: "Akun tidak memiliki peran yang valid. Hubungi Admin." },
        { status: 403 }
      );
    }

    const email = user.email?.trim().toLowerCase();
    if (!email || !user.emailVerified || decoded.email_verified !== true) {
      return NextResponse.json(
        { error: "Akun Google harus memiliki email terverifikasi." },
        { status: 403 }
      );
    }

    const tutor = await getFirebaseTutorProfile(user.uid, email, user.displayName ?? undefined);
    if (tutor) {
      return NextResponse.json(
        { error: "Akun Tutor belum memiliki role yang valid. Hubungi Admin studio." },
        { status: 403 }
      );
    }

    const name = user.displayName?.trim() || email.split("@")[0];
    const member = await ensureFirebaseMemberProfile(user.uid, email, name);
    if (member.archivedAt) {
      return NextResponse.json({ error: "Akun Member ini sudah diarsipkan." }, { status: 403 });
    }

    await auth.setCustomUserClaims(user.uid, {
      ...user.customClaims,
      role: "member",
      username: createGoogleUsername(user.uid),
    });

    return NextResponse.json({ role: "member" }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firebase Authentication." },
        { status: 503 }
      );
    }

    const code = (error as { code?: string | number }).code;
    if (code === "auth/id-token-expired" || code === "auth/argument-error") {
      return NextResponse.json({ error: "Sesi Google sudah kedaluwarsa. Coba masuk kembali." }, { status: 401 });
    }
    if (code === 7 || code === "7" || code === "permission-denied") {
      console.error(
        "Google member profile provisioning failed",
        error instanceof Error ? error.message : "Unknown Firestore error"
      );
      return NextResponse.json(
        { error: "Profil Member gagal disiapkan. Periksa konfigurasi dan izin Firestore server." },
        { status: 503 }
      );
    }

    console.error("Firebase Google authentication failed", code ?? "unknown");
    return NextResponse.json(
      { error: "Login Google gagal disiapkan. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
