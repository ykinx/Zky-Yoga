import "server-only";

import { type Firestore, type Transaction } from "firebase-admin/firestore";
import { isValidIsoDate } from "@/lib/studio-date";

export async function getAvailableCompensation(
  transaction: Transaction,
  firestore: Firestore,
  memberId: string,
  today: string
) {
  const snapshot = await transaction.get(
    firestore.collection("compensation").where("memberId", "==", memberId)
  );
  const available = snapshot.docs.filter((document) => document.data().status === "available");
  const eligible = available.filter((document) => {
    const validUntil = document.data().validUntil;
    return typeof validUntil === "string" && isValidIsoDate(validUntil) && validUntil >= today;
  });
  const expired = available.filter((document) => !eligible.includes(document));

  expired.forEach((document) => transaction.update(document.ref, { status: "expired" }));
  eligible.sort((a, b) => {
    const first = String(a.data().validUntil);
    const second = String(b.data().validUntil);
    return first.localeCompare(second);
  });

  return { eligible, expiredCount: expired.length };
}
