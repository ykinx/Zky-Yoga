import "server-only";

import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import type { Tutor } from "@/types/yoga";

export async function getFirebaseTutorProfile(
  uid: string,
  email: string,
  displayName?: string
): Promise<Tutor | null> {
  const firestore = getFirebaseAdminFirestore();
  const tutorByUid = await firestore.collection("tutors").doc(uid).get();
  const profile = tutorByUid.exists
    ? tutorByUid
    : (
        await firestore
          .collection("tutors")
          .where("email", "==", email.trim().toLowerCase())
          .limit(1)
          .get()
      ).docs[0];

  if (!profile?.exists) return null;

  const data = profile.data() ?? {};
  return {
    id: profile.id,
    name: typeof data.name === "string" ? data.name : displayName || email.split("@")[0],
    email: typeof data.email === "string" ? data.email : email,
    phone: typeof data.phone === "string" ? data.phone : "",
    specialties: Array.isArray(data.specialties)
      ? data.specialties.filter((specialty: unknown): specialty is string => typeof specialty === "string")
      : undefined,
    bio: typeof data.bio === "string" ? data.bio : "",
    avatarUrl: typeof data.avatarUrl === "string" ? data.avatarUrl : "/zky-yoga-logo.png",
    active: data.active !== false,
  };
}
