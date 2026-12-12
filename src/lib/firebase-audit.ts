import "server-only";

import { FieldValue, type Firestore } from "firebase-admin/firestore";
import type { AuditLogRecord, UserRole } from "@/types/yoga";

interface AuditActor {
  uid: string;
  email?: string;
  role: UserRole;
}

type AuditInput = Omit<AuditLogRecord, "id" | "actorId" | "actorEmail" | "actorRole" | "createdAt">;

export function prepareAuditLog(
  firestore: Firestore,
  actor: AuditActor,
  input: AuditInput
) {
  const ref = firestore.collection("audit_logs").doc();
  return {
    ref,
    data: {
      actorId: actor.uid,
      actorEmail: actor.email ?? "",
      actorRole: actor.role,
      ...input,
      createdAt: FieldValue.serverTimestamp(),
    },
  };
}
