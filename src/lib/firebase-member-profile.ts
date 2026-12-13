import "server-only";

import type { Member } from "@/types/yoga";
import { getFirebaseAdminFirestore } from "@/lib/firebase-admin";
import { DEFAULT_MEMBER_AVATAR } from "@/lib/member-avatar";

export async function getFirebaseMemberProfile(uid: string): Promise<Member | null> {
  const snapshot = await getFirebaseAdminFirestore().collection("members").doc(uid).get();
  if (!snapshot.exists) return null;
  return { ...snapshot.data(), id: snapshot.id } as Member;
}

export async function ensureFirebaseMemberProfile(
  uid: string,
  email: string,
  name: string
): Promise<Member> {
  const firestore = getFirebaseAdminFirestore();
  const memberRef = firestore.collection("members").doc(uid);

  return firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(memberRef);
    if (snapshot.exists) {
      const member = { ...snapshot.data(), id: snapshot.id } as Member;
      if (member.avatarUrl !== DEFAULT_MEMBER_AVATAR) {
        transaction.update(memberRef, { avatarUrl: DEFAULT_MEMBER_AVATAR });
      }
      return { ...member, avatarUrl: DEFAULT_MEMBER_AVATAR };
    }

    const today = new Date().toISOString().slice(0, 10);
    const member: Member = {
      id: uid,
      name,
      email,
      phone: "",
      avatarUrl: DEFAULT_MEMBER_AVATAR,
      status: "inactive",
      joinDate: today,
      membershipValidUntil: today,
      regularQuota: 0,
      compensationQuota: 0,
      totalAttended: 0,
    };
    const { id: _id, ...profile } = member;
    transaction.create(memberRef, profile);
    return member;
  });
}
