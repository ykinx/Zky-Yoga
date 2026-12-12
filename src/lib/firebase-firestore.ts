// src/lib/firebase-firestore.ts
// Helper CRUD Firestore untuk semua koleksi yoga studio

import {
  db,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  onSnapshot,
} from "./firebase";
import type {
  Member,
  Tutor,
  WeeklyScheduleTemplate,
  DailyClassSession,
  AttendanceRecord,
  CompensationRecord,
  AutomatedSystemLog,
} from "@/types/yoga";

// ============================================================
// MEMBERS
// ============================================================
export async function fetchAllMembers(): Promise<Member[]> {
  const snap = await getDocs(collection(db, "members"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Member));
}

export async function fetchMemberById(id: string): Promise<Member | null> {
  const snap = await getDoc(doc(db, "members", id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Member) : null;
}

export async function saveMember(member: Member): Promise<void> {
  const { id, ...data } = member;
  await setDoc(doc(db, "members", id), { ...data, updatedAt: Timestamp.now() });
}

export async function updateMemberField(id: string, data: Partial<Member>): Promise<void> {
  await updateDoc(doc(db, "members", id), { ...data, updatedAt: Timestamp.now() });
}

export async function deleteMemberById(id: string): Promise<void> {
  await deleteDoc(doc(db, "members", id));
}

// ============================================================
// TUTORS
// ============================================================
export async function fetchAllTutors(): Promise<Tutor[]> {
  const snap = await getDocs(collection(db, "tutors"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Tutor));
}

export async function saveTutor(tutor: Tutor): Promise<void> {
  const { id, ...data } = tutor;
  await setDoc(doc(db, "tutors", id), { ...data, updatedAt: Timestamp.now() });
}

// ============================================================
// SCHEDULES (Weekly Templates)
// ============================================================
export async function fetchAllSchedules(): Promise<WeeklyScheduleTemplate[]> {
  const snap = await getDocs(collection(db, "schedules"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as WeeklyScheduleTemplate));
}

export async function saveSchedule(schedule: WeeklyScheduleTemplate): Promise<void> {
  const { id, ...data } = schedule;
  await setDoc(doc(db, "schedules", id), data);
}

export async function deleteScheduleById(id: string): Promise<void> {
  await deleteDoc(doc(db, "schedules", id));
}

// ============================================================
// SESSIONS (Daily)
// ============================================================
export async function fetchAllSessions(): Promise<DailyClassSession[]> {
  const snap = await getDocs(query(collection(db, "sessions"), orderBy("date", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as DailyClassSession));
}

export async function saveSession(session: DailyClassSession): Promise<void> {
  const { id, ...data } = session;
  await setDoc(doc(db, "sessions", id), data);
}

export async function updateSession(id: string, data: Partial<DailyClassSession>): Promise<void> {
  await updateDoc(doc(db, "sessions", id), data);
}

// ============================================================
// ATTENDANCE
// ============================================================
export async function fetchAttendanceByMember(memberId: string): Promise<AttendanceRecord[]> {
  const q = query(
    collection(db, "attendance"),
    where("memberId", "==", memberId),
    orderBy("checkInTime", "desc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord));
}

export async function fetchAttendanceBySession(sessionId: string): Promise<AttendanceRecord[]> {
  const q = query(collection(db, "attendance"), where("sessionId", "==", sessionId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord));
}

export async function fetchAllAttendance(): Promise<AttendanceRecord[]> {
  const snap = await getDocs(query(collection(db, "attendance"), orderBy("checkInTime", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRecord));
}

export async function addAttendance(record: Omit<AttendanceRecord, "id">): Promise<string> {
  const ref = await addDoc(collection(db, "attendance"), {
    ...record,
    createdAt: Timestamp.now(),
  });
  return ref.id;
}

// ============================================================
// COMPENSATION
// ============================================================
export async function fetchCompensationByMember(memberId: string): Promise<CompensationRecord[]> {
  const q = query(
    collection(db, "compensation"),
    where("memberId", "==", memberId),
    orderBy("grantedDate", "desc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CompensationRecord));
}

export async function fetchAllCompensation(): Promise<CompensationRecord[]> {
  const snap = await getDocs(collection(db, "compensation"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CompensationRecord));
}

export async function addCompensation(record: Omit<CompensationRecord, "id">): Promise<string> {
  const ref = await addDoc(collection(db, "compensation"), record);
  return ref.id;
}

export async function updateCompensation(id: string, data: Partial<CompensationRecord>): Promise<void> {
  await updateDoc(doc(db, "compensation", id), data);
}

// ============================================================
// SYSTEM LOGS
// ============================================================
export async function addSystemLog(log: Omit<AutomatedSystemLog, "id">): Promise<void> {
  await addDoc(collection(db, "system_logs"), { ...log, createdAt: Timestamp.now() });
}

export async function fetchRecentLogs(limit = 50): Promise<AutomatedSystemLog[]> {
  const q = query(collection(db, "system_logs"), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.slice(0, limit).map((d) => ({ id: d.id, ...d.data() } as AutomatedSystemLog));
}

export function listenToSessions(callback: (sessions: DailyClassSession[]) => void) {
  return onSnapshot(
    query(collection(db, "sessions"), orderBy("date", "desc")),
    (snap) => {
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() } as DailyClassSession));
      callback(data);
    }
  );
}
