// src/lib/firebase-auth-client.ts
// Helper fungsi Firebase Authentication untuk client-side

import {
  browserLocalPersistence,
  browserSessionPersistence,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  setPersistence,
  signInWithPopup,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updatePassword,
  type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import type {
  AppNotification,
  AuditLogRecord,
  AttendanceRecord,
  CompensationRecord,
  DailyClassSession,
  Member,
  MembershipHistoryRecord,
  PaymentRecord,
  StudioHoliday,
  Tutor,
  WeeklyScheduleTemplate,
} from "@/types/yoga";

export interface AuthResult {
  success: boolean;
  user?: User;
  role?: "admin" | "tutor" | "member";
  profileId?: string; // ID member/tutor dari Firestore
  member?: Member;
  tutor?: Tutor;
  error?: string;
}

export interface AuthenticatedProfile {
  role: "admin" | "tutor" | "member";
  adminName?: string;
  profileId?: string;
  member?: Member;
  tutor?: Tutor;
}

export interface OwnProfileUpdate {
  name: string;
  phone?: string;
  bio?: string;
  specialties?: string[];
}

export interface MembershipRecordsResult {
  history: MembershipHistoryRecord[];
  payments: PaymentRecord[];
  truncated: boolean;
}

interface SessionFetchResult {
  sessions: DailyClassSession[];
  needsMigration: boolean;
}

interface AdminMembersFetchResult {
  members: Member[];
  archivedMembers: Member[];
}

const inFlightSessionFetches = new Map<string, Promise<SessionFetchResult>>();
const inFlightAdminMemberFetches = new Map<string, Promise<AdminMembersFetchResult>>();
const inFlightAdminTutorFetches = new Map<string, Promise<Tutor[]>>();
const inFlightMemberAttendanceFetches = new Map<string, Promise<AttendanceRecord[]>>();
const inFlightTutorAttendanceFetches = new Map<string, Promise<AttendanceRecord[]>>();

function dedupeRequest<T>(
  requests: Map<string, Promise<T>>,
  key: string,
  createRequest: () => Promise<T>
): Promise<T> {
  const pendingRequest = requests.get(key);
  if (pendingRequest) return pendingRequest;

  const request = createRequest().then(
    (result) => {
      if (requests.get(key) === request) requests.delete(key);
      return result;
    },
    (error: unknown) => {
      if (requests.get(key) === request) requests.delete(key);
      throw error;
    }
  );
  requests.set(key, request);
  return request;
}

async function postMembershipAction(payload: Record<string, unknown>) {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");
  const response = await fetch("/api/admin/memberships", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const result = (await response.json()) as {
    error?: string;
    member?: Member;
    payment?: PaymentRecord;
    history?: MembershipHistoryRecord;
  };
  if (!response.ok) throw new Error(result.error ?? "Transaksi membership gagal disimpan.");
  return result;
}

export async function fetchMembershipRecords(memberId?: string): Promise<MembershipRecordsResult> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi akun tidak ditemukan. Silakan login kembali.");
  const params = new URLSearchParams();
  if (memberId) params.set("memberId", memberId);
  const response = await fetch(`/api/admin/memberships${params.size ? `?${params}` : ""}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  const result = (await response.json()) as MembershipRecordsResult & { error?: string };
  if (!response.ok || !Array.isArray(result.history) || !Array.isArray(result.payments)) {
    throw new Error(result.error ?? "Riwayat membership gagal dimuat.");
  }
  return result;
}

export async function renewAdminMembership(
  memberId: string,
  monthsAdded: number
): Promise<Member> {
  const result = await postMembershipAction({ action: "renew", memberId, monthsAdded });
  if (!result.member) throw new Error("Data membership tidak diterima dari server.");
  return result.member;
}

export async function recordAdminPayment(input: {
  memberId: string;
  amount: number;
  paymentMethod: PaymentRecord["paymentMethod"];
  paymentDate: string;
  notes: string;
  monthsAdded: number;
}): Promise<{ payment: PaymentRecord; history: MembershipHistoryRecord }> {
  const result = await postMembershipAction({ action: "payment", ...input });
  if (!result.payment || !result.history) {
    throw new Error("Data pembayaran tidak diterima dari server.");
  }
  return { payment: result.payment, history: result.history };
}

export async function fetchOwnProfile(): Promise<OwnProfileUpdate> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi akun tidak ditemukan. Silakan login kembali.");
  const response = await fetch("/api/profile", {
    cache: "no-store",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  const result = (await response.json()) as OwnProfileUpdate & { error?: string };
  if (!response.ok || typeof result.name !== "string") {
    throw new Error(result.error ?? "Profil gagal dimuat dari server.");
  }
  return result;
}

export async function saveOwnProfile(profile: OwnProfileUpdate): Promise<OwnProfileUpdate> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi akun tidak ditemukan. Silakan login kembali.");
  const response = await fetch("/api/profile", {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(profile),
  });
  const result = (await response.json()) as { profile?: OwnProfileUpdate; error?: string };
  if (!response.ok || !result.profile) {
    throw new Error(result.error ?? "Profil gagal disimpan.");
  }
  return result.profile;
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user?.email) throw new Error("Sesi akun tidak ditemukan. Silakan login kembali.");
  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
  } catch (error: unknown) {
    const code = (error as { code?: string }).code;
    if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
      throw new Error("Password saat ini tidak sesuai.");
    }
    if (code === "auth/weak-password") {
      throw new Error("Password baru terlalu lemah. Gunakan minimal 6 karakter.");
    }
    throw error;
  }
}

export interface MemberQrCheckInResult {
  success: boolean;
  message: string;
  quotaUsed?: "reguler" | "kompensasi";
  remainingRegular?: number;
  remainingCompensation?: number;
  member?: Member;
  attendance?: AttendanceRecord;
  compensationRecord?: CompensationRecord;
}

export interface ManualAttendanceResult {
  success: boolean;
  message: string;
  quotaUsed?: "reguler" | "kompensasi";
  remainingRegular?: number;
  remainingCompensation?: number;
  member?: Member;
  attendance?: AttendanceRecord;
  compensationRecord?: CompensationRecord;
}

export interface CancelSessionResult {
  session: DailyClassSession;
  alreadyCancelled: boolean;
  memberQuotas: Array<{ id: string; compensationQuota: number }>;
}

function isUserRole(role: unknown): role is AuthenticatedProfile["role"] {
  return role === "admin" || role === "tutor" || role === "member";
}

export async function getAuthenticatedProfile(
  user: User,
  forceRefresh = false
): Promise<AuthenticatedProfile | null> {
  let tokenResult = await user.getIdTokenResult(forceRefresh);
  let role = tokenResult.claims.role;

  if (!isUserRole(role) && tokenResult.signInProvider === "google.com") {
    const response = await fetch("/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: await user.getIdToken(forceRefresh) }),
    });
    const result = (await response.json()) as { error?: string; role?: unknown };

    if (!response.ok || !isUserRole(result.role)) {
      throw new Error(result.error ?? "Akun Google belum dapat disiapkan untuk masuk.");
    }

    await user.getIdToken(true);
    tokenResult = await user.getIdTokenResult();
    role = tokenResult.claims.role;
  }

  if (!isUserRole(role)) return null;

  if (role === "member") {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: await user.getIdToken(forceRefresh) }),
    });
    const result = (await response.json()) as {
      error?: string;
      profileId?: string;
      member?: Member;
    };

    if (!response.ok || !result.profileId || !result.member) {
      throw new Error(result.error ?? "Profil member gagal disiapkan.");
    }

    return { role, profileId: result.profileId, member: result.member };
  }

  if (role === "tutor") {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: await user.getIdToken(forceRefresh) }),
    });
    const result = (await response.json()) as {
      error?: string;
      profileId?: string;
      tutor?: Tutor;
    };

    if (!response.ok || !result.profileId || !result.tutor) {
      throw new Error(result.error ?? "Profil tutor gagal dimuat.");
    }

    return { role, profileId: result.profileId, tutor: result.tutor };
  }

  let adminName = user.displayName ?? "Administrator";
  try {
    const profile = await fetchOwnProfile();
    adminName = profile.name;
  } catch (error: unknown) {
    console.error("Could not load administrator profile name:", error);
  }
  return { role, adminName };
}

export async function fetchAdminMembers(): Promise<AdminMembersFetchResult> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  return dedupeRequest(inFlightAdminMemberFetches, user.uid, async () => {
    const response = await fetch("/api/admin/members", {
      cache: "no-store",
      headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    });
    const result = (await response.json()) as {
      error?: string;
      members?: Member[];
      archivedMembers?: Member[];
    };

    if (
      !response.ok ||
      !Array.isArray(result.members) ||
      !Array.isArray(result.archivedMembers)
    ) {
      throw new Error(result.error ?? "Data member gagal dimuat dari server.");
    }

    return { members: result.members, archivedMembers: result.archivedMembers };
  });
}

export async function fetchAdminTutors(): Promise<Tutor[]> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  return dedupeRequest(inFlightAdminTutorFetches, user.uid, async () => {
    const response = await fetch("/api/admin/tutors", {
      cache: "no-store",
      headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    });
    const result = (await response.json()) as { error?: string; tutors?: Tutor[] };
    if (!response.ok || !Array.isArray(result.tutors)) {
      throw new Error(result.error ?? "Daftar tutor gagal dimuat dari server.");
    }
    return result.tutors;
  });
}

export async function saveAdminTutorUpdates(
  id: string,
  updates: Partial<Omit<Tutor, "id" | "email" | "avatarUrl">>
): Promise<Tutor> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");
  const response = await fetch("/api/admin/tutors", {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id, updates }),
  });
  const result = (await response.json()) as { error?: string; tutor?: Tutor };
  if (!response.ok || !result.tutor) {
    throw new Error(result.error ?? "Profil tutor gagal diperbarui.");
  }
  return result.tutor;
}

export async function fetchMemberAttendance(): Promise<AttendanceRecord[]> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi member tidak ditemukan. Silakan login kembali.");

  return dedupeRequest(inFlightMemberAttendanceFetches, user.uid, async () => {
    const response = await fetch("/api/member/attendance", {
      cache: "no-store",
      headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    });
    const result = (await response.json()) as {
      error?: string;
      records?: AttendanceRecord[];
    };

    if (!response.ok || !Array.isArray(result.records)) {
      throw new Error(result.error ?? "Riwayat kehadiran gagal dimuat.");
    }

    return result.records;
  });
}

export async function fetchCompensationRecords(): Promise<CompensationRecord[]> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi pengguna tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/compensation", {
    cache: "no-store",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  const result = (await response.json()) as {
    error?: string;
    records?: CompensationRecord[];
  };
  if (!response.ok || !Array.isArray(result.records)) {
    throw new Error(result.error ?? "Data kompensasi gagal dimuat.");
  }
  return result.records;
}

export async function cancelClassSession(
  sessionId: string,
  reason: string
): Promise<CancelSessionResult> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi pengguna tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/sessions/cancel", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sessionId, reason }),
  });
  const result = (await response.json()) as CancelSessionResult & { error?: string };
  if (
    !response.ok ||
    !result.session ||
    !Array.isArray(result.memberQuotas) ||
    typeof result.alreadyCancelled !== "boolean"
  ) {
    throw new Error(result.error ?? "Pembatalan sesi gagal disimpan.");
  }
  return result;
}

export async function submitManualAttendance(
  sessionId: string,
  memberId: string
): Promise<ManualAttendanceResult> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi pengguna tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/attendance/manual", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sessionId, memberId }),
  });
  const result = (await response.json()) as ManualAttendanceResult & { error?: string };

  if (!response.ok) {
    throw new Error(result.error ?? "Absensi manual gagal disimpan.");
  }

  return result;
}

export async function saveAdminMemberUpdates(
  updates: Array<{ id: string; data: Partial<Omit<Member, "id">> }>,
  reason?: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/admin/members", {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      updates,
      reason,
    }),
  });
  const result = (await response.json()) as { error?: string };

  if (!response.ok) {
    throw new Error(result.error ?? "Perubahan data member gagal disimpan.");
  }
}

export async function adjustAdminMemberQuota(
  id: string,
  regularDelta: number,
  compensationDelta: number,
  reason: string
): Promise<{ member: Member; compensationRecords: CompensationRecord[] }> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/admin/members/quota", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id, regularDelta, compensationDelta, reason }),
  });
  const result = (await response.json()) as {
    error?: string;
    success?: boolean;
    message?: string;
    member?: Member;
    compensationRecords?: CompensationRecord[];
  };

  if (!response.ok || !result.success || !result.member || !Array.isArray(result.compensationRecords)) {
    throw new Error(result.error ?? result.message ?? "Penyesuaian kuota gagal disimpan.");
  }

  return { member: result.member, compensationRecords: result.compensationRecords };
}

export async function archiveAdminMember(id: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/admin/members", {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id }),
  });
  const result = (await response.json()) as { error?: string; archived?: boolean };

  if (!response.ok || result.archived !== true) {
    throw new Error(result.error ?? "Member gagal diarsipkan.");
  }
}

export async function restoreAdminMember(id: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/admin/members", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id }),
  });
  const result = (await response.json()) as { error?: string; restored?: boolean };
  if (!response.ok || result.restored !== true) {
    throw new Error(result.error ?? "Member gagal dipulihkan dari arsip.");
  }
}

export async function fetchAdminAuditLogs(): Promise<AuditLogRecord[]> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/admin/audit", {
    cache: "no-store",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  const result = (await response.json()) as { error?: string; records?: AuditLogRecord[] };
  if (!response.ok || !Array.isArray(result.records)) {
    throw new Error(result.error ?? "Audit trail gagal dimuat dari server.");
  }
  return result.records;
}

export async function fetchStudioHolidays(): Promise<StudioHoliday[]> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/admin/holidays", {
    cache: "no-store",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  const result = (await response.json()) as { error?: string; holidays?: StudioHoliday[] };
  if (!response.ok || !Array.isArray(result.holidays)) {
    throw new Error(result.error ?? "Kalender libur gagal dimuat dari server.");
  }
  return result.holidays;
}

export async function createStudioHoliday(date: string, name: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/admin/holidays", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ date, name }),
  });
  const result = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Hari libur gagal disimpan.");
}

export async function deleteStudioHoliday(date: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/admin/holidays", {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ date }),
  });
  const result = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Hari libur gagal dihapus.");
}

export async function fetchAdminAttendance(
  startDate?: string,
  endDate?: string
): Promise<{ records: AttendanceRecord[]; truncated: boolean }> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const params = new URLSearchParams();
  if (startDate) params.set("startDate", startDate);
  if (endDate) params.set("endDate", endDate);
  const response = await fetch(`/api/admin/attendance?${params.toString()}`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  const result = (await response.json()) as {
    error?: string;
    records?: AttendanceRecord[];
    truncated?: boolean;
  };
  if (!response.ok || !Array.isArray(result.records) || typeof result.truncated !== "boolean") {
    throw new Error(result.error ?? "Laporan kehadiran gagal dimuat.");
  }
  return { records: result.records, truncated: result.truncated };
}

export async function fetchAppNotifications(): Promise<AppNotification[]> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi pengguna tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/notifications", {
    cache: "no-store",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  const result = (await response.json()) as {
    error?: string;
    notifications?: AppNotification[];
  };
  if (!response.ok || !Array.isArray(result.notifications)) {
    throw new Error(result.error ?? "Notifikasi gagal dimuat.");
  }
  return result.notifications;
}

export async function submitMemberQrCheckIn(token: string): Promise<MemberQrCheckInResult> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi member tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/member/check-in", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ token }),
  });
  const result = (await response.json()) as MemberQrCheckInResult & { error?: string };

  if (!response.ok) {
    throw new Error(result.error ?? "Absensi gagal disimpan ke server.");
  }

  return result;
}

export async function fetchSchedules(): Promise<{
  schedules: WeeklyScheduleTemplate[];
  needsMigration: boolean;
}> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi pengguna tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/schedules", {
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  const result = (await response.json()) as {
    error?: string;
    schedules?: WeeklyScheduleTemplate[];
    needsMigration?: boolean;
  };

  if (
    !response.ok ||
    !Array.isArray(result.schedules) ||
    typeof result.needsMigration !== "boolean"
  ) {
    throw new Error(result.error ?? "Jadwal kelas gagal dimuat dari server.");
  }

  return { schedules: result.schedules, needsMigration: result.needsMigration };
}

export async function saveAdminSchedules(schedules: WeeklyScheduleTemplate[]): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/schedules", {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ schedules }),
  });
  const result = (await response.json()) as { error?: string };

  if (!response.ok) {
    throw new Error(result.error ?? "Jadwal kelas gagal disimpan ke server.");
  }
}

export async function fetchSessions(): Promise<SessionFetchResult> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi pengguna tidak ditemukan. Silakan login kembali.");

  return dedupeRequest(inFlightSessionFetches, user.uid, async () => {
    const response = await fetch("/api/sessions", {
      headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    });
    const result = (await response.json()) as {
      error?: string;
      sessions?: DailyClassSession[];
      needsMigration?: boolean;
    };

    if (
      !response.ok ||
      !Array.isArray(result.sessions) ||
      typeof result.needsMigration !== "boolean"
    ) {
      throw new Error(result.error ?? "Sesi kelas gagal dimuat dari server.");
    }

    return { sessions: result.sessions, needsMigration: result.needsMigration };
  });
}

export async function fetchTutorAttendance(sessionId: string): Promise<AttendanceRecord[]> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi tutor tidak ditemukan. Silakan login kembali.");

  return dedupeRequest(inFlightTutorAttendanceFetches, `${user.uid}:${sessionId}`, async () => {
    const response = await fetch(
      `/api/tutor/attendance?sessionId=${encodeURIComponent(sessionId)}`,
      { headers: { Authorization: `Bearer ${await user.getIdToken()}` } }
    );
    const result = (await response.json()) as {
      error?: string;
      records?: AttendanceRecord[];
    };

    if (!response.ok || !Array.isArray(result.records)) {
      throw new Error(result.error ?? "Data kehadiran sesi gagal dimuat.");
    }

    return result.records;
  });
}

export async function fetchTutorAttendanceHistory(): Promise<{
  sessions: DailyClassSession[];
  records: AttendanceRecord[];
}> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi tutor tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/tutor/attendance", {
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    cache: "no-store",
  });
  const result = (await response.json()) as {
    error?: string;
    sessions?: DailyClassSession[];
    records?: AttendanceRecord[];
  };

  if (!response.ok || !Array.isArray(result.sessions) || !Array.isArray(result.records)) {
    throw new Error(result.error ?? "Riwayat kehadiran gagal dimuat.");
  }

  return { sessions: result.sessions, records: result.records };
}

export async function saveAdminSessions(
  sessions: DailyClassSession[]
): Promise<DailyClassSession[]> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi pengguna tidak ditemukan. Silakan login kembali.");

  const response = await fetch("/api/sessions", {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sessions }),
  });
  const result = (await response.json()) as {
    error?: string;
    sessions?: DailyClassSession[];
  };

  if (!response.ok || !Array.isArray(result.sessions)) {
    throw new Error(result.error ?? "Sesi kelas gagal disimpan ke server.");
  }

  return result.sessions;
}

/**
 * Login dengan email + password.
 * Setelah login, ambil custom claim (role) dari token ID user.
 */
export async function signIn(
  email: string,
  password: string,
  rememberMe = true
): Promise<AuthResult> {
  try {
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence
    );
    const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    const user = credential.user;
    const profile = await getAuthenticatedProfile(user, true);
    if (!profile) {
      await firebaseSignOut(auth);
      return { success: false, error: "Akun tidak memiliki peran yang valid." };
    }

    return { success: true, user, ...profile };
  } catch (error: unknown) {
    const code = (error as { code?: string }).code;
    const messages: Record<string, string> = {
      "auth/invalid-credential": "Email atau password salah.",
      "auth/user-not-found": "Akun tidak ditemukan.",
      "auth/wrong-password": "Password salah.",
      "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi nanti.",
      "auth/user-disabled": "Akun dinonaktifkan.",
      "auth/network-request-failed": "Periksa koneksi internet Anda.",
    };
    return {
      success: false,
      error: messages[code ?? ""] ?? "Login gagal. Silakan coba kembali.",
    };
  }
}

export async function signInWithGoogle(rememberMe = true): Promise<AuthResult> {
  let user: User | undefined;

  try {
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence
    );
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const credential = await signInWithPopup(auth, provider);
    user = credential.user;

    const profile = await getAuthenticatedProfile(user, true);
    if (!profile) {
      await firebaseSignOut(auth);
      return { success: false, error: "Akun Google tidak memiliki peran yang valid." };
    }

    return { success: true, user, ...profile };
  } catch (error: unknown) {
    if (user && auth.currentUser?.uid === user.uid) {
      await firebaseSignOut(auth).catch((signOutError: unknown) => {
        console.error("Could not sign out after Google authentication failed:", signOutError);
      });
    }

    const code = (error as { code?: string }).code;
    const messages: Record<string, string> = {
      "auth/account-exists-with-different-credential":
        "Email ini sudah terdaftar dengan metode masuk lain. Gunakan metode tersebut atau hubungi Admin.",
      "auth/cancelled-popup-request": "Permintaan masuk Google dibatalkan.",
      "auth/operation-not-allowed":
        "Login Google belum diaktifkan pada Firebase Authentication.",
      "auth/popup-blocked": "Popup Google diblokir browser. Izinkan popup lalu coba lagi.",
      "auth/popup-closed-by-user": "Login Google dibatalkan.",
      "auth/unauthorized-domain":
        "Domain aplikasi belum diizinkan untuk login Google di Firebase.",
    };

    return {
      success: false,
      error:
        messages[code ?? ""] ??
        (error instanceof Error ? error.message : "Login Google gagal. Silakan coba kembali."),
    };
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

/**
 * Logout dari Firebase Auth
 */
export async function signOut(): Promise<void> {
  await firebaseSignOut(auth);
}

/**
 * Pantau perubahan status autentikasi (dipanggil sekali di provider)
 */
export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Ambil data profil member/tutor saat ini dari Firestore berdasarkan UID user
 */
export async function getProfileByUid(
  collectionName: "members" | "tutors",
  uid: string
): Promise<Record<string, unknown> | null> {
  try {
    const ref = doc(db, collectionName, uid);
    const snap = await getDoc(ref);
    if (snap.exists()) return { id: snap.id, ...snap.data() };
  } catch {}
  return null;
}
