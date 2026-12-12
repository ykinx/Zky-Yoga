import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
} from "@/lib/firebase-admin";
import { prepareAuditLog } from "@/lib/firebase-audit";
import type { Tutor } from "@/types/yoga";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Akses hanya tersedia untuk admin." }, { status: 403 });
  }

  try {
    const snapshot = await getFirebaseAdminFirestore().collection("tutors").get();
    const tutors: Tutor[] = snapshot.docs
      .map((document) => {
        const data = document.data();
        return {
          id: document.id,
          name:
            typeof data.name === "string" && data.name.trim()
              ? data.name.trim()
              : typeof data.email === "string"
                ? data.email.split("@")[0]
                : "Tutor",
          email: typeof data.email === "string" ? data.email.trim().toLowerCase() : "",
          phone: typeof data.phone === "string" ? data.phone : "",
          bio: typeof data.bio === "string" ? data.bio : "",
          avatarUrl:
            typeof data.avatarUrl === "string" ? data.avatarUrl : "/zky-yoga-logo.png",
          active: data.active !== false,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json(
      { tutors },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not fetch tutor profiles for admin:", error);
    return NextResponse.json({ error: "Daftar tutor gagal dimuat dari server." }, { status: 503 });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function PATCH(request: Request) {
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
    !isRecord(payload.updates)
  ) {
    return NextResponse.json({ error: "Data perubahan tutor tidak valid." }, { status: 400 });
  }
  const updates = payload.updates;
  const allowedFields = new Set(["name", "phone", "bio", "specialties", "active"]);
  if (
    Object.keys(updates).length === 0 ||
    !Object.keys(updates).every((field) => allowedFields.has(field)) ||
    (updates.name !== undefined &&
      (typeof updates.name !== "string" || !updates.name.trim() || updates.name.length > 100)) ||
    (updates.phone !== undefined && (typeof updates.phone !== "string" || updates.phone.length > 30)) ||
    (updates.bio !== undefined && (typeof updates.bio !== "string" || updates.bio.length > 500)) ||
    (updates.specialties !== undefined &&
      (!Array.isArray(updates.specialties) ||
        updates.specialties.length > 20 ||
        !updates.specialties.every((item) => typeof item === "string" && item.trim().length <= 60))) ||
    (updates.active !== undefined && typeof updates.active !== "boolean")
  ) {
    return NextResponse.json({ error: "Kolom atau nilai perubahan tutor tidak valid." }, { status: 400 });
  }

  const tutorId = payload.id.trim();
  const normalized = {
    ...(typeof updates.name === "string" ? { name: updates.name.trim() } : {}),
    ...(typeof updates.phone === "string" ? { phone: updates.phone.trim() } : {}),
    ...(typeof updates.bio === "string" ? { bio: updates.bio.trim() } : {}),
    ...(Array.isArray(updates.specialties)
      ? {
          specialties: updates.specialties
            .map((item: unknown) => (typeof item === "string" ? item.trim() : ""))
            .filter(Boolean),
        }
      : {}),
    ...(typeof updates.active === "boolean" ? { active: updates.active } : {}),
  };

  try {
    let authUserToUpdate: Awaited<ReturnType<ReturnType<typeof getFirebaseAdminAuth>["getUser"]>> | undefined;
    if (typeof normalized.active === "boolean") {
      const auth = getFirebaseAdminAuth();
      const storedEmail = (
        await getFirebaseAdminFirestore().collection("tutors").doc(tutorId).get()
      ).data()?.email;
      const email = typeof storedEmail === "string" ? storedEmail.trim().toLowerCase() : "";
      try {
        authUserToUpdate = await auth.getUser(tutorId);
      } catch (error: unknown) {
        if ((error as { code?: string }).code !== "auth/user-not-found" || !email) {
          throw error;
        }
        try {
          authUserToUpdate = await auth.getUserByEmail(email);
        } catch (lookupError: unknown) {
          if ((lookupError as { code?: string }).code === "auth/user-not-found") {
            return NextResponse.json({ error: "Akun autentikasi tutor tidak ditemukan." }, { status: 404 });
          }
          throw lookupError;
        }
      }
      if (authUserToUpdate.customClaims?.role !== "tutor") {
        return NextResponse.json({ error: "Akun autentikasi tutor tidak cocok dengan profil." }, { status: 409 });
      }
    }

    const firestore = getFirebaseAdminFirestore();
    const tutorRef = firestore.collection("tutors").doc(tutorId);
    const tutorSnapshot = await tutorRef.get();
    if (!tutorSnapshot.exists) {
      return NextResponse.json({ error: "Profil tutor tidak ditemukan." }, { status: 404 });
    }

    await firestore.runTransaction(async (transaction) => {
      transaction.update(tutorRef, {
        ...normalized,
        updatedAt: FieldValue.serverTimestamp(),
      });
      const audit = prepareAuditLog(firestore, user, {
        action: "tutor.updated",
        entityType: "tutor",
        entityId: tutorId,
        summary: `Profil tutor ${tutorSnapshot.data()?.name ?? tutorId} diperbarui pada kolom: ${Object.keys(normalized).join(", ")}.`,
      });
      transaction.create(audit.ref, audit.data);
    });

    if (authUserToUpdate && typeof normalized.active === "boolean") {
      const auth = getFirebaseAdminAuth();
      await auth.updateUser(authUserToUpdate.uid, { disabled: !normalized.active });
      if (!normalized.active) await auth.revokeRefreshTokens(authUserToUpdate.uid);
    }

    return NextResponse.json(
      { tutor: { id: tutorId, ...tutorSnapshot.data(), ...normalized } },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firebase." }, { status: 503 });
    }
    console.error("Could not update tutor profile:", error);
    return NextResponse.json({ error: "Profil tutor gagal diperbarui." }, { status: 503 });
  }
}
