import { NextResponse } from "next/server";
import {
  FirebaseAdminConfigurationError,
  getFirebaseAdminAuth,
  getFirebaseAdminFirestore,
} from "@/lib/firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { authenticateApiRequest } from "@/lib/firebase-api-auth";
import { prepareAuditLog } from "@/lib/firebase-audit";
import type { Member } from "@/types/yoga";

export const runtime = "nodejs";

interface MemberUpdate {
  id: string;
  data: Partial<Omit<Member, "id">>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAuthUserNotFound(error: unknown): boolean {
  return isRecord(error) && error.code === "auth/user-not-found";
}

function isMemberUpdate(value: unknown): value is MemberUpdate {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id || !isRecord(value.data)) {
    return false;
  }

  const data = value.data;
  const allowedFields = new Set([
    "name",
    "email",
    "phone",
    "status",
    "joinDate",
    "membershipValidUntil",
    "regularQuota",
    "compensationQuota",
    "totalAttended",
    "avatarUrl",
    "notes",
  ]);
  if (Object.keys(data).length === 0 || !Object.keys(data).every((field) => allowedFields.has(field))) {
    return false;
  }

  return (
    (data.name === undefined || typeof data.name === "string") &&
    (data.email === undefined || typeof data.email === "string") &&
    (data.phone === undefined || typeof data.phone === "string") &&
    (data.status === undefined ||
      data.status === "active" ||
      data.status === "inactive" ||
      data.status === "expired") &&
    (data.joinDate === undefined || typeof data.joinDate === "string") &&
    (data.membershipValidUntil === undefined || typeof data.membershipValidUntil === "string") &&
    (data.regularQuota === undefined ||
      (typeof data.regularQuota === "number" &&
        Number.isInteger(data.regularQuota) &&
        data.regularQuota >= 0)) &&
    (data.compensationQuota === undefined ||
      (typeof data.compensationQuota === "number" &&
        Number.isInteger(data.compensationQuota) &&
        data.compensationQuota >= 0)) &&
    (data.totalAttended === undefined ||
      (typeof data.totalAttended === "number" &&
        Number.isInteger(data.totalAttended) &&
        data.totalAttended >= 0)) &&
    (data.avatarUrl === undefined || typeof data.avatarUrl === "string") &&
    (data.notes === undefined || typeof data.notes === "string")
  );
}

export async function GET(request: Request) {
  const user = await authenticateApiRequest(request);
  if (user instanceof NextResponse) return user;
  if (user.role !== "admin") {
    return NextResponse.json({ error: "Akses hanya tersedia untuk admin." }, { status: 403 });
  }

  try {
    const snapshot = await getFirebaseAdminFirestore().collection("members").get();
    const nonMemberUids = new Set<string>();
    const auth = getFirebaseAdminAuth();
    for (let offset = 0; offset < snapshot.docs.length; offset += 100) {
      const users = await auth.getUsers(
        snapshot.docs.slice(offset, offset + 100).map((document) => ({ uid: document.id }))
      );
      users.users.forEach((authUser) => {
        const role = authUser.customClaims?.role;
        if (role === "admin" || role === "tutor") nonMemberUids.add(authUser.uid);
      });
    }

    const members: Member[] = [];
    const archivedMembers: Member[] = [];
    snapshot.docs.forEach((document) => {
      if (nonMemberUids.has(document.id)) return;
      const { updatedAt: _updatedAt, ...data } = document.data();
      const member = { id: document.id, ...data } as Member;
      if (member.archivedAt) archivedMembers.push(member);
      else members.push(member);
    });
    return NextResponse.json({ members, archivedMembers }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not fetch admin member data:", error);
    return NextResponse.json({ error: "Data member gagal dimuat dari server." }, { status: 503 });
  }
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
    !Array.isArray(payload.updates) ||
    payload.updates.length === 0 ||
    payload.updates.length > 500 ||
    !payload.updates.every(isMemberUpdate)
  ) {
    return NextResponse.json({ error: "Data perubahan member tidak valid." }, { status: 400 });
  }
  const memberUpdates = payload.updates as MemberUpdate[];
  const quotaUpdates = memberUpdates.some(
    ({ data }) => data.regularQuota !== undefined || data.compensationQuota !== undefined
  );
  const reason =
    typeof payload.reason === "string" && payload.reason.trim().length <= 500
      ? payload.reason.trim()
      : "";
  if (quotaUpdates && !reason) {
    return NextResponse.json(
      { error: "Setiap perubahan kuota harus disertai alasan (maksimal 500 karakter)." },
      { status: 400 }
    );
  }

  try {
    const firestore = getFirebaseAdminFirestore();
    for (let offset = 0; offset < memberUpdates.length; offset += 200) {
      const batch = firestore.batch();
      memberUpdates.slice(offset, offset + 200).forEach(({ id, data }) => {
        batch.set(
          firestore.collection("members").doc(id),
          { ...data, updatedAt: FieldValue.serverTimestamp() },
          { merge: true }
        );
        const audit = prepareAuditLog(firestore, user, {
          action: "member.updated",
          entityType: "member",
          entityId: id,
          summary: `Data member diperbarui pada kolom: ${Object.keys(data).join(", ")}.${reason ? ` Alasan: ${reason}` : ""}`,
        });
        batch.create(audit.ref, audit.data);
      });
      await batch.commit();
    }
    return NextResponse.json({ updated: memberUpdates.length }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not save admin member changes:", error);
    return NextResponse.json({ error: "Perubahan data member gagal disimpan." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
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

  if (!isRecord(payload) || typeof payload.id !== "string" || !payload.id.trim()) {
    return NextResponse.json({ error: "ID member tidak valid." }, { status: 400 });
  }

  const memberId = payload.id.trim();
  try {
    const auth = getFirebaseAdminAuth();
    const firestore = getFirebaseAdminFirestore();
    const memberRef = firestore.collection("members").doc(memberId);
    const memberSnapshot = await memberRef.get();
    if (!memberSnapshot.exists) {
      return NextResponse.json({ error: "Member tidak ditemukan." }, { status: 404 });
    }
    const member = memberSnapshot.data() as Member;

    let authWasDisabled = member.authWasDisabled ?? false;
    let hasAuthAccount = true;
    let previousAuthDisabled = true;
    let authStateChanged = false;
    try {
      const authUser = await auth.getUser(memberId);
      previousAuthDisabled = authUser.disabled;
      if (!member.archivedAt) authWasDisabled = authUser.disabled;
      if (!authUser.disabled) {
        await auth.updateUser(memberId, { disabled: true });
        authStateChanged = true;
      }
    } catch (error) {
      if (!isAuthUserNotFound(error)) throw error;
      hasAuthAccount = false;
    }

    if (member.archivedAt) {
      return NextResponse.json({ archived: true }, { status: 200 });
    }

    try {
      await firestore.runTransaction(async (transaction) => {
        const currentMember = await transaction.get(memberRef);
        if (!currentMember.exists) throw new Error("Member tidak ditemukan.");
        const currentData = currentMember.data() as Member;
        if (currentData.archivedAt) return;
        const audit = prepareAuditLog(firestore, user, {
          action: "member.archived",
          entityType: "member",
          entityId: memberId,
          summary: `Akun member ${currentData.name} diarsipkan; riwayat tetap dipertahankan.`,
        });
        transaction.update(memberRef, {
          archivedAt: new Date().toISOString(),
          archivedBy: user.uid,
          authWasDisabled: hasAuthAccount ? authWasDisabled : true,
          updatedAt: FieldValue.serverTimestamp(),
        });
        transaction.create(audit.ref, audit.data);
      });
    } catch (error) {
      if (hasAuthAccount && authStateChanged) {
        try {
          await auth.updateUser(memberId, { disabled: previousAuthDisabled });
        } catch (rollbackError) {
          console.error("Could not restore member login after archive failure:", rollbackError);
          return NextResponse.json(
            { error: "Arsip gagal disimpan dan status akun login tidak berhasil dipulihkan. Periksa akun Firebase sebelum mencoba lagi." },
            { status: 503 }
          );
        }
      }
      throw error;
    }

    return NextResponse.json({ archived: true }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firebase Authentication atau Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not archive admin member:", error);
    return NextResponse.json(
      { error: "Member gagal diarsipkan. Silakan coba kembali." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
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
  if (!isRecord(payload) || typeof payload.id !== "string" || !payload.id.trim()) {
    return NextResponse.json({ error: "ID member tidak valid." }, { status: 400 });
  }

  const memberId = payload.id.trim();
  try {
    const auth = getFirebaseAdminAuth();
    const firestore = getFirebaseAdminFirestore();
    const memberRef = firestore.collection("members").doc(memberId);
    const memberSnapshot = await memberRef.get();
    if (!memberSnapshot.exists) {
      return NextResponse.json({ error: "Member tidak ditemukan." }, { status: 404 });
    }
    const member = memberSnapshot.data() as Member;
    if (!member.archivedAt) {
      return NextResponse.json({ error: "Member ini tidak sedang diarsipkan." }, { status: 409 });
    }

    let hasAuthAccount = true;
    let previousAuthDisabled = false;
    let authStateChanged = false;
    try {
      const authUser = await auth.getUser(memberId);
      previousAuthDisabled = authUser.disabled;
      const desiredDisabled = member.authWasDisabled === true;
      if (authUser.disabled !== desiredDisabled) {
        await auth.updateUser(memberId, { disabled: desiredDisabled });
        authStateChanged = true;
      }
    } catch (error) {
      if (!isAuthUserNotFound(error)) throw error;
      hasAuthAccount = false;
    }

    try {
      await firestore.runTransaction(async (transaction) => {
        const currentMember = await transaction.get(memberRef);
        if (!currentMember.exists) throw new Error("Member tidak ditemukan.");
        const currentData = currentMember.data() as Member;
        if (!currentData.archivedAt) return;
        const audit = prepareAuditLog(firestore, user, {
          action: "member.restored",
          entityType: "member",
          entityId: memberId,
          summary: `Akun member ${currentData.name} dipulihkan dari arsip.`,
        });
        transaction.update(memberRef, {
          archivedAt: FieldValue.delete(),
          archivedBy: FieldValue.delete(),
          authWasDisabled: FieldValue.delete(),
          updatedAt: FieldValue.serverTimestamp(),
        });
        transaction.create(audit.ref, audit.data);
      });
    } catch (error) {
      if (hasAuthAccount && authStateChanged) {
        try {
          await auth.updateUser(memberId, { disabled: previousAuthDisabled });
        } catch (rollbackError) {
          console.error("Could not restore member login after restore failure:", rollbackError);
          return NextResponse.json(
            { error: "Pemulihan profil gagal dan status akun login tidak berhasil dipulihkan. Periksa akun Firebase sebelum mencoba lagi." },
            { status: 503 }
          );
        }
      }
      throw error;
    }

    return NextResponse.json({ restored: true }, { status: 200 });
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        { error: "Server belum dikonfigurasi untuk Firebase Authentication atau Firestore." },
        { status: 503 }
      );
    }
    console.error("Could not restore archived member:", error);
    return NextResponse.json({ error: "Member gagal dipulihkan dari arsip." }, { status: 503 });
  }
}
