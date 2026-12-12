import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { FirebaseAdminConfigurationError, getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import type { AuditLogRecord } from "@/types/yoga";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Akses hanya tersedia untuk admin." }, { status: 403 });
  }

  try {
    const snapshot = await getFirebaseAdminFirestore()
      .collection("audit_logs")
      .orderBy("createdAt", "desc")
      .limit(250)
      .get();
    const records: AuditLogRecord[] = snapshot.docs.map((document) => {
      const data = document.data();
      const createdAt =
        data.createdAt instanceof Timestamp ? data.createdAt.toDate().toISOString() : "";
      return {
        id: document.id,
        actorId: String(data.actorId ?? ""),
        actorEmail: String(data.actorEmail ?? ""),
        actorRole: data.actorRole,
        action: String(data.action ?? ""),
        entityType: data.entityType,
        entityId: String(data.entityId ?? ""),
        summary: String(data.summary ?? ""),
        createdAt,
      } as AuditLogRecord;
    });

    return NextResponse.json(
      { records },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json({ error: "Server belum dikonfigurasi untuk Firestore." }, { status: 503 });
    }
    console.error("Could not fetch audit log:", error);
    return NextResponse.json({ error: "Audit trail gagal dimuat dari server." }, { status: 503 });
  }
}
