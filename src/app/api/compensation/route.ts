import { NextResponse } from "next/server";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import { FirebaseAdminConfigurationError, getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import type { CompensationRecord } from "@/types/yoga";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role === "tutor") {
    return NextResponse.json({ error: "Data kompensasi tidak tersedia untuk tutor." }, { status: 403 });
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    if (user.role === "member") {
      const memberSnapshot = await firestore.collection("members").doc(user.uid).get();
      if (!memberSnapshot.exists || memberSnapshot.data()?.archivedAt) {
        return NextResponse.json({ error: "Profil member tidak aktif." }, { status: 403 });
      }
    }

    const recordsSnapshot =
      user.role === "member"
        ? await firestore
            .collection("compensation")
            .where("memberId", "==", user.uid)
            .limit(1000)
            .get()
        : await firestore.collection("compensation").limit(5000).get();
    const records = recordsSnapshot.docs
      .map((document) => ({ id: document.id, ...document.data() }) as CompensationRecord)
      .sort((a, b) =>
        String(b.grantedDate ?? "").localeCompare(String(a.grantedDate ?? ""))
      );

    return NextResponse.json(
      { records },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not load compensation records:", error);
    return NextResponse.json({ error: "Data kompensasi gagal dimuat dari server." }, { status: 503 });
  }
}
