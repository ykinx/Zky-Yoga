import "server-only";

import { NextResponse } from "next/server";
import { FirebaseAdminConfigurationError, getFirebaseAdminAuth } from "@/lib/firebase-admin";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";
import type { UserRole } from "@/types/yoga";

export interface AuthenticatedApiUser {
  uid: string;
  email?: string;
  role: UserRole;
}

export async function authenticateApiRequest(
  request: Request
): Promise<AuthenticatedApiUser | NextResponse> {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!idToken) {
    return NextResponse.json({ error: "Token autentikasi tidak ditemukan." }, { status: 401 });
  }

  let user: AuthenticatedApiUser;
  try {
    const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken);
    if (decoded.role !== "admin" && decoded.role !== "tutor" && decoded.role !== "member") {
      return NextResponse.json({ error: "Akun tidak memiliki peran yang valid." }, { status: 403 });
    }
    user = { uid: decoded.uid, email: decoded.email, role: decoded.role };
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firebase Authentication." },
        { status: 503 }
      );
    }

    return NextResponse.json({ error: "Token tidak valid atau sudah kedaluwarsa." }, { status: 401 });
  }

  if (user.role === "tutor") {
    try {
      const tutor = user.email ? await getFirebaseTutorProfile(user.uid, user.email) : null;
      if (!tutor || tutor.active === false) {
        return NextResponse.json({ error: "Akun tutor tidak aktif atau profil tidak ditemukan." }, { status: 403 });
      }
    } catch (error) {
      if (error instanceof FirebaseAdminConfigurationError) {
        return NextResponse.json(
          { error: "Server belum dikonfigurasi untuk Firestore." },
          { status: 503 }
        );
      }
      console.error("Could not verify tutor account status:", error);
      return NextResponse.json({ error: "Status akun tutor gagal diverifikasi." }, { status: 503 });
    }
  }

  return user;
}
