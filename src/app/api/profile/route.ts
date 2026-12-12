import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import { FirebaseAdminConfigurationError, getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { getFirebaseTutorProfile } from "@/lib/firebase-tutor-profile";

export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateProfile(payload: unknown) {
  if (!isRecord(payload)) return null;
  const allowedFields = new Set(["name", "phone", "bio", "specialties"]);
  if (Object.keys(payload).some((key) => !allowedFields.has(key))) return null;
  if (
    typeof payload.name !== "string" ||
    payload.name.trim().length < 2 ||
    payload.name.trim().length > 100 ||
    (payload.phone !== undefined &&
      (typeof payload.phone !== "string" || payload.phone.length > 30)) ||
    (payload.bio !== undefined && (typeof payload.bio !== "string" || payload.bio.length > 500)) ||
    (payload.specialties !== undefined &&
      (!Array.isArray(payload.specialties) ||
        payload.specialties.length > 20 ||
        !payload.specialties.every(
          (item) => typeof item === "string" && item.trim().length <= 60
        )))
  ) {
    return null;
  }
  return {
    name: payload.name.trim(),
    ...(typeof payload.phone === "string" ? { phone: payload.phone.trim() } : {}),
    ...(typeof payload.bio === "string" ? { bio: payload.bio.trim() } : {}),
    ...(Array.isArray(payload.specialties)
      ? { specialties: payload.specialties.map((item) => item.trim()).filter(Boolean) }
      : {}),
  };
}

export async function GET(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;

  try {
    const firestore = getFirebaseAdminFirestore();
    if (user.role === "member") {
      const snapshot = await firestore.collection("members").doc(user.uid).get();
      const data = snapshot.data();
      if (!data || data.archivedAt) {
        return NextResponse.json({ error: "Profil member tidak aktif." }, { status: 403 });
      }
      return NextResponse.json(
        { name: data.name ?? "", phone: data.phone ?? "" },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    if (user.role === "tutor") {
      const tutor = user.email ? await getFirebaseTutorProfile(user.uid, user.email) : null;
      if (!tutor) return NextResponse.json({ error: "Profil tutor tidak ditemukan." }, { status: 404 });
      return NextResponse.json(
        tutor,
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const snapshot = await firestore.collection("users").doc(user.uid).get();
    return NextResponse.json(
      { name: snapshot.data()?.name ?? "Administrator", phone: snapshot.data()?.phone ?? "" },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not load user profile:", error);
    return NextResponse.json({ error: "Profil gagal dimuat dari server." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const profile = validateProfile(payload);
  if (!profile) {
    return NextResponse.json({ error: "Nama atau data profil tidak valid." }, { status: 400 });
  }
  if (user.role !== "tutor" && ("bio" in profile || "specialties" in profile)) {
    return NextResponse.json({ error: "Kolom tersebut hanya tersedia untuk profil tutor." }, { status: 400 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    if (user.role === "member") {
      const memberRef = firestore.collection("members").doc(user.uid);
      const snapshot = await memberRef.get();
      if (!snapshot.exists || snapshot.data()?.archivedAt) {
        return NextResponse.json({ error: "Profil member tidak aktif." }, { status: 403 });
      }
      await memberRef.update({ ...profile, updatedAt: FieldValue.serverTimestamp() });
    } else if (user.role === "tutor") {
      const tutor = user.email ? await getFirebaseTutorProfile(user.uid, user.email) : null;
      if (!tutor) return NextResponse.json({ error: "Profil tutor tidak ditemukan." }, { status: 404 });
      await firestore.collection("tutors").doc(tutor.id).update({
        ...profile,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      await firestore.collection("users").doc(user.uid).set(
        { ...profile, updatedAt: FieldValue.serverTimestamp() },
        { merge: true }
      );
    }

    return NextResponse.json({ profile }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not update user profile:", error);
    return NextResponse.json({ error: "Profil gagal disimpan." }, { status: 503 });
  }
}
