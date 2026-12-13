"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  DayOfWeek,
  UserRole,
  Tutor,
  Member,
  WeeklyScheduleTemplate,
  DailyClassSession,
  AttendanceRecord,
  CompensationRecord,
  AutomatedSystemLog,
  MemberStatus,
} from "@/types/yoga";
import { DEFAULT_MEMBER_AVATAR } from "@/lib/member-avatar";
import type { OwnProfileUpdate } from "@/lib/firebase-auth-client";

export interface ToastInfo {
  id: string;
  message: string;
  type: "success" | "error" | "info" | "warning";
}

interface CheckInResult {
  success: boolean;
  message: string;
  quotaUsed?: "reguler" | "kompensasi";
  remainingRegular?: number;
  remainingCompensation?: number;
}

interface YogaContextType {
  // Authentication
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  currentRole: UserRole;
  currentAdminName: string;
  currentTutorId: string;
  currentMemberId: string;
  currentTutor: Tutor | undefined;
  currentMember: Member | undefined;
  login: (role: UserRole, profileId?: string, member?: Member, tutor?: Tutor) => void;
  logout: () => Promise<void>;
  updateOwnProfile: (profile: OwnProfileUpdate) => Promise<boolean>;

  // Data
  tutors: Tutor[];
  tutorsLoading: boolean;
  tutorDataError: string | null;
  refreshAdminTutors: (force?: boolean) => Promise<void>;
  updateAdminTutor: (tutor: Tutor) => void;
  members: Member[];
  archivedMembers: Member[];
  membersLoading: boolean;
  memberDataError: string | null;
  refreshAdminMembers: (force?: boolean) => Promise<void>;
  weeklySchedules: WeeklyScheduleTemplate[];
  weeklySchedulesLoading: boolean;
  dailySessions: DailyClassSession[];
  refreshDailySessions: () => Promise<DailyClassSession[]>;
  attendanceRecords: AttendanceRecord[];
  compensationRecords: CompensationRecord[];
  systemLogs: AutomatedSystemLog[];

  // Toast
  toasts: ToastInfo[];
  showToast: (message: string, type?: "success" | "error" | "info" | "warning") => void;
  removeToast: (id: string) => void;

  // Member management
  addMember: (data: Omit<Member, "id" | "totalAttended">) => Promise<boolean>;
  archiveMember: (id: string) => Promise<boolean>;
  restoreMember: (id: string) => Promise<boolean>;
  updateMember: (id: string, data: Partial<Member>) => Promise<boolean>;
  updateMemberStatus: (id: string, status: MemberStatus) => Promise<boolean>;
  renewMembership: (id: string, monthsToAdd?: number) => Promise<boolean>;
  adjustMemberQuota: (
    id: string,
    regularDelta: number,
    compensationDelta: number,
    reason: string
  ) => Promise<boolean>;

  // Schedule & Class sessions
  addWeeklySchedule: (template: Omit<WeeklyScheduleTemplate, "id">) => Promise<boolean>;
  updateWeeklySchedule: (
    id: string,
    template: Partial<WeeklyScheduleTemplate>
  ) => Promise<boolean>;
  deleteWeeklySchedule: (id: string) => Promise<boolean>;
  generateDailySessionsForDate: (date: string, templateId: string) => Promise<void>;
  toggleSessionQr: (sessionId: string, activeState?: boolean) => Promise<void>;
  regenerateSessionQr: (sessionId: string) => Promise<void>;
  cancelSession: (sessionId: string, reason: string) => Promise<boolean>;

  // Attendance & Check-in
  checkInMemberByQr: (
    sessionId: string,
    memberId: string,
    providedToken?: string,
    sessionsOverride?: DailyClassSession[]
  ) => Promise<CheckInResult>;
  manualCheckIn: (
    sessionId: string,
    memberId: string
  ) => Promise<CheckInResult>;

}

const YogaContext = createContext<YogaContextType | undefined>(undefined);

const STORAGE_KEYS = {
  AUTH: "prana_yoga_authenticated",
  ROLE: "prana_yoga_role",
  TUTOR_ID: "prana_yoga_tutor_id",
  MEMBER_ID: "prana_yoga_member_id",
  TUTORS: "prana_yoga_tutors_v1",
  MEMBERS: "prana_yoga_members_v1",
  WEEKLY_SCHEDULE: "prana_yoga_schedules_v1",
  DAILY_SESSIONS: "prana_yoga_sessions_v1",
  ATTENDANCE: "prana_yoga_attendance_v1",
  COMPENSATION: "prana_yoga_compensation_v1",
  LOGS: "prana_yoga_logs_v1",
  LEGACY_DATA_CLEARED: "prana_yoga_legacy_data_cleared_v1",
};

const ADMIN_DATA_STALE_MS = 5 * 60 * 1000;
const SESSION_REFRESH_INTERVAL_MS = 30 * 1000;

export const YogaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Authentication
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);

  // Role and account profile from the authenticated Firebase user
  const [currentRole, setCurrentRole] = useState<UserRole>("admin");
  const [currentAdminName, setCurrentAdminName] = useState("Administrator");
  const [currentTutorId, setCurrentTutorId] = useState<string>("");
  const [currentMemberId, setCurrentMemberId] = useState<string>("");
  const [isLocalDataLoaded, setIsLocalDataLoaded] = useState(false);

  // Core Data States
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [tutorsLoading, setTutorsLoading] = useState(true);
  const [tutorDataError, setTutorDataError] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [archivedMembers, setArchivedMembers] = useState<Member[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberDataError, setMemberDataError] = useState<string | null>(null);
  const [weeklySchedules, setWeeklySchedules] = useState<WeeklyScheduleTemplate[]>([]);
  const [weeklySchedulesLoading, setWeeklySchedulesLoading] = useState(false);
  const [dailySessions, setDailySessions] = useState<DailyClassSession[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [compensationRecords, setCompensationRecords] = useState<CompensationRecord[]>([]);
  const [systemLogs, setSystemLogs] = useState<AutomatedSystemLog[]>([]);
  const adminMembersRequest = useRef<Promise<void> | null>(null);
  const adminTutorsRequest = useRef<Promise<void> | null>(null);
  const lastAdminMembersRefresh = useRef(0);
  const lastAdminTutorsRefresh = useRef(0);
  const lastSessionsRefresh = useRef(0);
  const isCurrentMemberActive =
    currentRole !== "member" ||
    members.some(
      (member) =>
        member.id === currentMemberId && member.status === "active" && !member.archivedAt
    );

  // Toasts
  const [toasts, setToasts] = useState<ToastInfo[]>([]);

  // Load application data from localStorage on client mount
  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEYS.LEGACY_DATA_CLEARED) !== "true") {
        Object.values(STORAGE_KEYS)
          .filter((key) => key !== STORAGE_KEYS.LEGACY_DATA_CLEARED)
          .forEach((key) => localStorage.removeItem(key));
        localStorage.setItem(STORAGE_KEYS.LEGACY_DATA_CLEARED, "true");
        return;
      }

      const savedMembers = localStorage.getItem(STORAGE_KEYS.MEMBERS);
      if (savedMembers) setMembers(JSON.parse(savedMembers));

      const savedSchedules = localStorage.getItem(STORAGE_KEYS.WEEKLY_SCHEDULE);
      if (savedSchedules) setWeeklySchedules(JSON.parse(savedSchedules));

      const savedSessions = localStorage.getItem(STORAGE_KEYS.DAILY_SESSIONS);
      if (savedSessions) setDailySessions(JSON.parse(savedSessions));

      const savedAttendance = localStorage.getItem(STORAGE_KEYS.ATTENDANCE);
      if (savedAttendance) setAttendanceRecords(JSON.parse(savedAttendance));

      const savedComp = localStorage.getItem(STORAGE_KEYS.COMPENSATION);
      if (savedComp) setCompensationRecords(JSON.parse(savedComp));

      const savedLogs = localStorage.getItem(STORAGE_KEYS.LOGS);
      if (savedLogs) setSystemLogs(JSON.parse(savedLogs));
    } catch {
      // fallback to initial
    } finally {
      setIsLocalDataLoaded(true);
    }
  }, []);

  // Restore the session only from Firebase, never from client-controlled localStorage.
  useEffect(() => {
    let active = true;
    let authRequest = 0;
    let unsubscribe: (() => void) | undefined;

    void import("@/lib/firebase-auth-client")
      .then(({ getAuthenticatedProfile, onAuthChange, signOut }) => {
        if (!active) return;

        unsubscribe = onAuthChange((user) => {
          const requestId = ++authRequest;
          if (!user) {
            setIsAuthenticated(false);
            setCurrentRole("admin");
            setCurrentAdminName("Administrator");
            setCurrentTutorId("");
            setCurrentMemberId("");
            setIsAuthLoading(false);
            return;
          }

          void getAuthenticatedProfile(user)
            .then((profile) => {
              if (!active || requestId !== authRequest) return;
              if (!profile) {
                setIsAuthenticated(false);
                setCurrentRole("admin");
                setCurrentAdminName("Administrator");
                setCurrentTutorId("");
                setCurrentMemberId("");
                setIsAuthLoading(false);
                void signOut().catch((error: unknown) => {
                  console.error("Could not sign out an account without a valid role:", error);
                });
                return;
              }

              setIsAuthenticated(true);
              setCurrentRole(profile.role);
              if (profile.role === "admin") {
                setCurrentAdminName(profile.adminName ?? "Administrator");
              }
              setCurrentTutorId(profile.role === "tutor" ? profile.profileId ?? "" : "");
              setCurrentMemberId(profile.role === "member" ? profile.profileId ?? "" : "");
              if (profile.member) {
                const memberProfile = profile.member;
                setMembers((current) => [
                  memberProfile,
                  ...current.filter((member) => member.id !== memberProfile.id),
                ]);
              }
              if (profile.tutor) {
                const tutorProfile = profile.tutor;
                setTutors((current) => [
                  tutorProfile,
                  ...current.filter((tutor) => tutor.id !== tutorProfile.id),
                ]);
              }
              setIsAuthLoading(false);
            })
            .catch((error: unknown) => {
              if (!active || requestId !== authRequest) return;
              console.error("Could not restore Firebase authentication:", error);
              setIsAuthenticated(false);
              setCurrentRole("admin");
              setCurrentAdminName("Administrator");
              setCurrentTutorId("");
              setCurrentMemberId("");
              setIsAuthLoading(false);
            });
        });
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not initialize Firebase authentication:", error);
        setIsAuthenticated(false);
        setIsAuthLoading(false);
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const refreshAdminMembers = useCallback(
    (force = false): Promise<void> => {
      if (!isAuthenticated || currentRole !== "admin") return Promise.resolve();
      if (
        !force &&
        lastAdminMembersRefresh.current > 0 &&
        Date.now() - lastAdminMembersRefresh.current < ADMIN_DATA_STALE_MS
      ) {
        return Promise.resolve();
      }
      if (adminMembersRequest.current) return adminMembersRequest.current;

      setMembersLoading(true);
      setMemberDataError(null);
      const request = (async () => {
        try {
          const { fetchAdminMembers } = await import("@/lib/firebase-auth-client");
          const data = await fetchAdminMembers();
          setMembers(data.members);
          setArchivedMembers(data.archivedMembers);
          setMemberDataError(null);
          lastAdminMembersRefresh.current = Date.now();
        } catch (error: unknown) {
          console.error("Could not load member data:", error);
          setMemberDataError(
            error instanceof Error ? error.message : "Data member gagal dimuat dari server."
          );
        } finally {
          setMembersLoading(false);
        }
      })();
      adminMembersRequest.current = request;
      return request.then(() => {
        if (adminMembersRequest.current === request) adminMembersRequest.current = null;
      });
    },
    [currentRole, isAuthenticated]
  );

  const refreshAdminTutors = useCallback(
    (force = false): Promise<void> => {
      if (!isAuthenticated || currentRole !== "admin") return Promise.resolve();
      if (
        !force &&
        lastAdminTutorsRefresh.current > 0 &&
        Date.now() - lastAdminTutorsRefresh.current < ADMIN_DATA_STALE_MS
      ) {
        return Promise.resolve();
      }
      if (adminTutorsRequest.current) return adminTutorsRequest.current;

      setTutorsLoading(true);
      setTutorDataError(null);
      const request = (async () => {
        try {
          const { fetchAdminTutors } = await import("@/lib/firebase-auth-client");
          const result = await fetchAdminTutors();
          setTutors(result);
          setTutorDataError(null);
          lastAdminTutorsRefresh.current = Date.now();
        } catch (error: unknown) {
          console.error("Could not load tutor profiles:", error);
          setTutorDataError(
            error instanceof Error ? error.message : "Daftar tutor gagal dimuat dari server."
          );
        } finally {
          setTutorsLoading(false);
        }
      })();
      adminTutorsRequest.current = request;
      return request.then(() => {
        if (adminTutorsRequest.current === request) adminTutorsRequest.current = null;
      });
    },
    [currentRole, isAuthenticated]
  );

  const updateAdminTutor = useCallback((tutor: Tutor) => {
    setTutors((current) =>
      current.map((existing) => (existing.id === tutor.id ? tutor : existing))
    );
  }, []);

  useEffect(() => {
    if (!isAuthenticated || currentRole !== "admin") return;

    const refreshWhenStale = () => {
      if (
        document.visibilityState === "visible" &&
        lastAdminTutorsRefresh.current > 0 &&
        Date.now() - lastAdminTutorsRefresh.current >= ADMIN_DATA_STALE_MS
      ) {
        void refreshAdminTutors();
      }
    };
    window.addEventListener("focus", refreshWhenStale);
    document.addEventListener("visibilitychange", refreshWhenStale);

    return () => {
      window.removeEventListener("focus", refreshWhenStale);
      document.removeEventListener("visibilitychange", refreshWhenStale);
    };
  }, [currentRole, isAuthenticated, refreshAdminTutors]);

  useEffect(() => {
    if (!isAuthenticated || !isLocalDataLoaded) return;
    if (!isCurrentMemberActive) {
      setWeeklySchedules([]);
      setWeeklySchedulesLoading(false);
      return;
    }

    let active = true;
    const localSchedules = weeklySchedules;
    setWeeklySchedulesLoading(true);

    void import("@/lib/firebase-auth-client")
      .then(async ({ fetchSchedules, saveAdminSchedules }) => {
        const result = await fetchSchedules();
        if (!active) return;

        if (result.needsMigration && currentRole === "admin" && localSchedules.length > 0) {
          await saveAdminSchedules(localSchedules);
          if (!active) return;
          setWeeklySchedules(localSchedules);
          try {
            localStorage.setItem(STORAGE_KEYS.WEEKLY_SCHEDULE, JSON.stringify(localSchedules));
          } catch {}
          return;
        }

        setWeeklySchedules(result.schedules);
        try {
          localStorage.setItem(STORAGE_KEYS.WEEKLY_SCHEDULE, JSON.stringify(result.schedules));
        } catch {}
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load shared class schedules:", error);
        showToast(
          error instanceof Error ? error.message : "Jadwal kelas gagal dimuat dari server.",
          "error"
        );
      })
      .finally(() => {
        if (active) setWeeklySchedulesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentMemberId, currentRole, isAuthenticated, isCurrentMemberActive, isLocalDataLoaded]);

  useEffect(() => {
    if (!isAuthenticated || !isLocalDataLoaded) return;
    if (!isCurrentMemberActive) {
      setDailySessions([]);
      lastSessionsRefresh.current = 0;
      return;
    }

    let active = true;
    const localSessions = dailySessions;

    void import("@/lib/firebase-auth-client")
      .then(async ({ fetchSessions, saveAdminSessions }) => {
        const result = await fetchSessions();
        if (!active) return;
        lastSessionsRefresh.current = Date.now();

        let sessions = result.sessions;
        if (currentRole === "admin") {
          const remoteIds = new Set(sessions.map((session) => session.id));
          const mergedSessions = [
            ...sessions,
            ...localSessions.filter((session) => !remoteIds.has(session.id)),
          ];
          if (mergedSessions.length > sessions.length) {
            const savedSessions = await saveAdminSessions(mergedSessions);
            if (!active) return;
            sessions = savedSessions;
          }
        }

        setDailySessions(sessions);
        lastSessionsRefresh.current = Date.now();
        try {
          localStorage.setItem(STORAGE_KEYS.DAILY_SESSIONS, JSON.stringify(sessions));
        } catch {}
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load shared class sessions:", error);
        showToast(
          error instanceof Error ? error.message : "Sesi kelas gagal dimuat dari server.",
          "error"
        );
      });

    return () => {
      active = false;
    };
  }, [currentMemberId, currentRole, isAuthenticated, isCurrentMemberActive, isLocalDataLoaded]);

  useEffect(() => {
    if (!isAuthenticated || !isCurrentMemberActive) return;
    let active = true;
    let requestPending = false;

    const refreshVisibleSessions = async () => {
      if (requestPending || document.visibilityState !== "visible") return;
      requestPending = true;
      try {
        const { fetchSessions } = await import("@/lib/firebase-auth-client");
        const result = await fetchSessions();
        if (!active) return;
        setDailySessions(result.sessions);
        lastSessionsRefresh.current = Date.now();
        localStorage.setItem(STORAGE_KEYS.DAILY_SESSIONS, JSON.stringify(result.sessions));
      } catch (error: unknown) {
        if (!active) return;
        console.error("Could not refresh QR and class session status:", error);
      } finally {
        requestPending = false;
      }
    };

    const refreshIfStale = () => {
      if (
        lastSessionsRefresh.current === 0 ||
        Date.now() - lastSessionsRefresh.current >= SESSION_REFRESH_INTERVAL_MS
      ) {
        void refreshVisibleSessions();
      }
    };
    const intervalId = window.setInterval(
      refreshIfStale,
      SESSION_REFRESH_INTERVAL_MS
    );
    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [currentMemberId, isAuthenticated, currentRole, isCurrentMemberActive]);

  useEffect(() => {
    if (!isAuthenticated || currentRole !== "admin") return;

    void refreshAdminMembers(true);
    const refreshWhenStale = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastAdminMembersRefresh.current >= ADMIN_DATA_STALE_MS
      ) {
        void refreshAdminMembers();
      }
    };
    window.addEventListener("focus", refreshWhenStale);
    document.addEventListener("visibilitychange", refreshWhenStale);

    return () => {
      window.removeEventListener("focus", refreshWhenStale);
      document.removeEventListener("visibilitychange", refreshWhenStale);
    };
  }, [currentRole, isAuthenticated, refreshAdminMembers]);

  useEffect(() => {
    if (
      !isAuthenticated ||
      !isLocalDataLoaded ||
      (currentRole !== "admin" && currentRole !== "member")
    ) {
      return;
    }

    let active = true;
    void import("@/lib/firebase-auth-client")
      .then(({ fetchCompensationRecords }) => fetchCompensationRecords())
      .then((records) => {
        if (!active) return;
        setCompensationRecords(records);
        try {
          localStorage.setItem(STORAGE_KEYS.COMPENSATION, JSON.stringify(records));
        } catch {}
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load compensation records:", error);
        showToast(
          error instanceof Error ? error.message : "Data kompensasi gagal dimuat dari server.",
          "error"
        );
      });

    return () => {
      active = false;
    };
  }, [currentRole, isAuthenticated, isLocalDataLoaded]);

  // Save changes to localStorage
  const persistMemberChanges = async (data: Member[], reason?: string): Promise<boolean> => {
    if (currentRole !== "admin") return true;

    const currentMembers = new Map(members.map((member) => [member.id, member]));
    const updates = data.flatMap((member) => {
      const previous = currentMembers.get(member.id);
      if (!previous) {
        const { id, ...memberData } = member;
        return [{ id, data: memberData }];
      }

      const changes: Partial<Omit<Member, "id">> = {};
      if (previous.name !== member.name) changes.name = member.name;
      if (previous.email !== member.email) changes.email = member.email;
      if (previous.phone !== member.phone) changes.phone = member.phone;
      if (previous.status !== member.status) changes.status = member.status;
      if (previous.joinDate !== member.joinDate) changes.joinDate = member.joinDate;
      if (previous.membershipValidUntil !== member.membershipValidUntil) {
        changes.membershipValidUntil = member.membershipValidUntil;
      }
      if (previous.regularQuota !== member.regularQuota) changes.regularQuota = member.regularQuota;
      if (previous.compensationQuota !== member.compensationQuota) {
        changes.compensationQuota = member.compensationQuota;
      }
      if (previous.totalAttended !== member.totalAttended) changes.totalAttended = member.totalAttended;
      if (previous.avatarUrl !== member.avatarUrl) changes.avatarUrl = member.avatarUrl;
      if (previous.notes !== member.notes) changes.notes = member.notes;
      return Object.keys(changes).length > 0 ? [{ id: member.id, data: changes }] : [];
    });
    if (updates.length === 0) return true;

    try {
      const { saveAdminMemberUpdates } = await import("@/lib/firebase-auth-client");
      await saveAdminMemberUpdates(updates, reason);
      return true;
    } catch (error: unknown) {
      console.error("Could not save member changes:", error);
      showToast(
        error instanceof Error ? error.message : "Perubahan data member gagal disimpan.",
        "error"
      );
      return false;
    }
  };

  const saveMembers = (data: Member[], persistToServer = true) => {
    setMembers(data);
    try {
      localStorage.setItem(STORAGE_KEYS.MEMBERS, JSON.stringify(data));
    } catch {}

    if (persistToServer) void persistMemberChanges(data);
  };

  const saveSchedules = async (data: WeeklyScheduleTemplate[]): Promise<boolean> => {
    try {
      const { saveAdminSchedules } = await import("@/lib/firebase-auth-client");
      await saveAdminSchedules(data);
    } catch (error: unknown) {
      console.error("Could not save shared class schedules:", error);
      showToast(
        error instanceof Error ? error.message : "Jadwal kelas gagal disimpan ke server.",
        "error"
      );
      return false;
    }

    setWeeklySchedules(data);
    try {
      localStorage.setItem(STORAGE_KEYS.WEEKLY_SCHEDULE, JSON.stringify(data));
    } catch {}
    return true;
  };

  const saveSessions = async (data: DailyClassSession[]): Promise<boolean> => {
    try {
      const { saveAdminSessions } = await import("@/lib/firebase-auth-client");
      const sessionsToSave =
        currentRole === "tutor"
          ? data.filter((session) => session.tutorId === currentTutorId)
          : data;
      const savedSessions = await saveAdminSessions(sessionsToSave);
      const savedById = new Map(savedSessions.map((session) => [session.id, session]));
      const persistedSessions =
        currentRole === "tutor"
          ? data.map((session) => savedById.get(session.id) ?? session)
          : savedSessions;
      setDailySessions(persistedSessions);
      try {
        localStorage.setItem(STORAGE_KEYS.DAILY_SESSIONS, JSON.stringify(persistedSessions));
      } catch {}
    } catch (error: unknown) {
      console.error("Could not save shared class sessions:", error);
      showToast(
        error instanceof Error ? error.message : "Sesi kelas gagal disimpan ke server.",
        "error"
      );
      return false;
    }
    return true;
  };

  const refreshDailySessions = async (): Promise<DailyClassSession[]> => {
    if (!isCurrentMemberActive) {
      setDailySessions([]);
      return [];
    }

    const { fetchSessions } = await import("@/lib/firebase-auth-client");
    const result = await fetchSessions();
    setDailySessions(result.sessions);
    lastSessionsRefresh.current = Date.now();
    try {
      localStorage.setItem(STORAGE_KEYS.DAILY_SESSIONS, JSON.stringify(result.sessions));
    } catch {}
    return result.sessions;
  };

  const saveAttendance = (data: AttendanceRecord[]) => {
    setAttendanceRecords(data);
    try {
      localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(data));
    } catch {}
  };

  const saveCompensation = (data: CompensationRecord[]) => {
    setCompensationRecords(data);
    try {
      localStorage.setItem(STORAGE_KEYS.COMPENSATION, JSON.stringify(data));
    } catch {}
  };

  const addSystemLog = (
    category: AutomatedSystemLog["category"],
    title: string,
    detail: string,
    status: "success" | "warning" | "info" = "info"
  ) => {
    const newLog: AutomatedSystemLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toLocaleString("id-ID", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).replace(/\./g, ":"),
      category,
      title,
      detail,
      status,
    };
    const updated = [newLog, ...systemLogs].slice(0, 50);
    setSystemLogs(updated);
    try {
      localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(updated));
    } catch {}
  };

  // Toast Helpers
  const showToast = (message: string, type: "success" | "error" | "info" | "warning" = "info") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Current Impersonated User
  const currentTutor = tutors.find((t) => t.id === currentTutorId);
  const currentMember = members.find((m) => m.id === currentMemberId);

  // ===================== AUTH =====================
  const login = (role: UserRole, profileId?: string, member?: Member, tutor?: Tutor) => {
    setIsAuthenticated(true);
    setCurrentRole(role);
    setCurrentTutorId(role === "tutor" ? profileId ?? "" : "");
    setCurrentMemberId(role === "member" ? profileId ?? "" : "");
    if (member) {
      setMembers((current) => [member, ...current.filter((existing) => existing.id !== member.id)]);
    }
    if (tutor) {
      setTutors((current) => [tutor, ...current.filter((existing) => existing.id !== tutor.id)]);
    }
    setIsAuthLoading(false);
  };

  const logout = async () => {
    const { signOut } = await import("@/lib/firebase-auth-client");
    await signOut();
    setIsAuthenticated(false);
    setCurrentRole("admin");
    setCurrentAdminName("Administrator");
    setCurrentTutorId("");
    setCurrentMemberId("");
    setIsAuthLoading(false);
    lastAdminMembersRefresh.current = 0;
    lastAdminTutorsRefresh.current = 0;
    lastSessionsRefresh.current = 0;
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH);
      localStorage.removeItem(STORAGE_KEYS.ROLE);
      localStorage.removeItem(STORAGE_KEYS.TUTOR_ID);
      localStorage.removeItem(STORAGE_KEYS.MEMBER_ID);
    } catch {}
  };

  const updateOwnProfile = async (profile: OwnProfileUpdate): Promise<boolean> => {
    try {
      const { saveOwnProfile: saveProfile } = await import("@/lib/firebase-auth-client");
      const saved = await saveProfile(profile);
      if (currentRole === "admin") {
        setCurrentAdminName(saved.name);
      } else if (currentRole === "member" && currentMember) {
        saveMembers(
          members.map((member) =>
            member.id === currentMember.id
              ? { ...member, name: saved.name, phone: saved.phone ?? member.phone }
              : member
          ),
          false
        );
      } else if (currentRole === "tutor" && currentTutor) {
        setTutors((current) =>
          current.map((tutor) =>
            tutor.id === currentTutor.id
              ? {
                  ...tutor,
                  name: saved.name,
                  phone: saved.phone ?? tutor.phone,
                  bio: saved.bio ?? tutor.bio,
                  specialties: saved.specialties ?? tutor.specialties,
                }
              : tutor
          )
        );
      }
      showToast("Profil berhasil diperbarui.", "success");
      return true;
    } catch (error: unknown) {
      console.error("Could not update own profile:", error);
      showToast(
        error instanceof Error ? error.message : "Profil gagal diperbarui.",
        "error"
      );
      return false;
    }
  };

  // ===================== MEMBER MANAGEMENT =====================
  const addMember = async (data: Omit<Member, "id" | "totalAttended">): Promise<boolean> => {
    const newId = `member-${Date.now()}`;
    const newMember: Member = {
      ...data,
      id: newId,
      totalAttended: 0,
      regularQuota: data.regularQuota ?? 10,
      compensationQuota: data.compensationQuota ?? 0,
      avatarUrl: DEFAULT_MEMBER_AVATAR,
    };
    const updated = [newMember, ...members];
    if (!(await persistMemberChanges(updated, `Pendaftaran member ${newMember.name}`))) return false;
    saveMembers(updated, false);
    addSystemLog(
      "membership_validation",
      "Member Baru Didaftarkan",
      `Member ${newMember.name} berhasil ditambahkan dengan kuota awal ${newMember.regularQuota} kelas reguler.`,
      "success"
    );
    showToast(`Member ${newMember.name} berhasil ditambahkan!`, "success");
    return true;
  };

  const archiveMember = async (id: string): Promise<boolean> => {
    const member = members.find((item) => item.id === id);
    if (!member || currentRole !== "admin") return false;

    try {
      const { archiveAdminMember } = await import("@/lib/firebase-auth-client");
      await archiveAdminMember(id);
    } catch (error: unknown) {
      console.error("Could not archive member:", error);
      showToast(
        error instanceof Error ? error.message : "Member gagal diarsipkan.",
        "error"
      );
      return false;
    }

    const archivedMember = { ...member, archivedAt: new Date().toISOString() };
    saveMembers(members.filter((item) => item.id !== id), false);
    setArchivedMembers((current) => [archivedMember, ...current.filter((item) => item.id !== id)]);
    addSystemLog(
      "membership_validation",
      "Member Diarsipkan",
      "Akun login dinonaktifkan; profil, riwayat absensi, dan kompensasi dipertahankan.",
      "warning"
    );
    showToast(`Member ${member.name} berhasil diarsipkan. Riwayatnya tetap tersimpan.`, "success");
    return true;
  };

  const restoreMember = async (id: string): Promise<boolean> => {
    const member = archivedMembers.find((item) => item.id === id);
    if (!member || currentRole !== "admin") return false;

    try {
      const { restoreAdminMember } = await import("@/lib/firebase-auth-client");
      await restoreAdminMember(id);
    } catch (error: unknown) {
      console.error("Could not restore archived member:", error);
      showToast(
        error instanceof Error ? error.message : "Member gagal dipulihkan dari arsip.",
        "error"
      );
      return false;
    }

    const { archivedAt: _archivedAt, archivedBy: _archivedBy, authWasDisabled: _authWasDisabled, ...restored } =
      member;
    setArchivedMembers(archivedMembers.filter((item) => item.id !== id));
    saveMembers([restored, ...members.filter((item) => item.id !== id)], false);
    showToast(`Member ${member.name} berhasil dipulihkan.`, "success");
    return true;
  };

  const updateMember = async (id: string, data: Partial<Member>): Promise<boolean> => {
    const updated = members.map((m) => (m.id === id ? { ...m, ...data } : m));
    if (!(await persistMemberChanges(updated))) return false;
    saveMembers(updated, false);
    showToast("Data member berhasil diperbarui", "success");
    return true;
  };

  const updateMemberStatus = async (id: string, status: MemberStatus): Promise<boolean> => {
    const member = members.find((m) => m.id === id);
    if (!member) return false;
    const updated = members.map((m) => (m.id === id ? { ...m, status } : m));
    if (!(await persistMemberChanges(updated))) return false;
    saveMembers(updated, false);
    addSystemLog(
      "membership_validation",
      "Status Member Berubah",
      `Status member ${member.name} diubah menjadi "${status.toUpperCase()}".`,
      status === "active" ? "success" : "warning"
    );
    showToast(`Status member ${member.name} diubah menjadi ${status}`, "info");
    return true;
  };

  const renewMembership = async (id: string, monthsToAdd: number = 1): Promise<boolean> => {
    const member = members.find((m) => m.id === id);
    if (!member || currentRole !== "admin") return false;

    let updatedMember: Member;
    try {
      const { renewAdminMembership } = await import("@/lib/firebase-auth-client");
      updatedMember = await renewAdminMembership(id, monthsToAdd);
    } catch (error: unknown) {
      console.error("Could not renew membership:", error);
      showToast(error instanceof Error ? error.message : "Membership gagal diperpanjang.", "error");
      return false;
    }

    saveMembers(
      members.map((current) => (current.id === id ? updatedMember : current)),
      false
    );
    addSystemLog(
      "monthly_reset",
      "Perpanjangan Membership",
      `Membership ${member.name} diperpanjang hingga ${updatedMember.membershipValidUntil}. Kuota 10 kelas reguler telah diaktifkan kembali.`,
      "success"
    );
    showToast(`Membership ${member.name} diperpanjang hingga ${updatedMember.membershipValidUntil}!`, "success");
    return true;
  };

  const adjustMemberQuota = async (
    id: string,
    regularDelta: number,
    compensationDelta: number,
    reason: string
  ): Promise<boolean> => {
    const member = members.find((m) => m.id === id);
    if (!member || currentRole !== "admin") return false;

    let result: Awaited<ReturnType<typeof import("@/lib/firebase-auth-client").adjustAdminMemberQuota>>;
    try {
      const { adjustAdminMemberQuota: adjustQuota } = await import("@/lib/firebase-auth-client");
      result = await adjustQuota(id, regularDelta, compensationDelta, reason);
    } catch (error: unknown) {
      console.error("Could not adjust member quota:", error);
      showToast(
        error instanceof Error ? error.message : "Penyesuaian kuota gagal disimpan.",
        "error"
      );
      return false;
    }

    saveMembers(
      members.map((current) => (current.id === id ? result.member : current)),
      false
    );
    if (result.compensationRecords.length > 0) {
      saveCompensation([
        ...result.compensationRecords,
        ...compensationRecords.filter(
          (record) => !result.compensationRecords.some((updated) => updated.id === record.id)
        ),
      ]);
    }
    addSystemLog(
      "quota_automation",
      "Penyesuaian Kuota Manual",
      `Admin menyesuaikan kuota ${member.name}. Reguler: ${regularDelta >= 0 ? "+" : ""}${regularDelta}, Kompensasi: ${compensationDelta >= 0 ? "+" : ""}${compensationDelta}. Alasan: ${reason}`,
      "info"
    );
    showToast(`Kuota member ${member.name} berhasil diperbarui`, "success");
    return true;
  };

  // ===================== SCHEDULE MANAGEMENT =====================
  const addWeeklySchedule = async (
    template: Omit<WeeklyScheduleTemplate, "id">
  ): Promise<boolean> => {
    const newId = `sched-${Date.now()}`;
    const newSchedule: WeeklyScheduleTemplate = { ...template, id: newId };
    const updated = [...weeklySchedules, newSchedule];
    if (!(await saveSchedules(updated))) return false;
    showToast(`Jadwal kelas "${newSchedule.className}" berhasil ditambahkan!`, "success");
    return true;
  };

  const updateWeeklySchedule = async (
    id: string,
    partial: Partial<WeeklyScheduleTemplate>
  ): Promise<boolean> => {
    const updated = weeklySchedules.map((s) => (s.id === id ? { ...s, ...partial } : s));
    if (!(await saveSchedules(updated))) return false;
    showToast("Jadwal kelas berhasil diperbarui", "success");
    return true;
  };

  const deleteWeeklySchedule = async (id: string): Promise<boolean> => {
    const updated = weeklySchedules.filter((s) => s.id !== id);
    if (!(await saveSchedules(updated))) return false;
    showToast("Jadwal kelas dihapus", "info");
    return true;
  };

  const generateDailySessionsForDate = async (date: string, templateId: string) => {
    const selectedDate = new Date(`${date}T12:00:00`);
    if (Number.isNaN(selectedDate.getTime())) {
      showToast("Tanggal sesi tidak valid.", "error");
      return;
    }

    const dayOfWeekByIndex: Partial<Record<number, DayOfWeek>> = {
      1: "Senin",
      2: "Selasa",
      3: "Rabu",
      4: "Kamis",
      5: "Jumat",
    };
    const dayOfWeek = dayOfWeekByIndex[selectedDate.getDay()];
    if (!dayOfWeek) {
      showToast("Jadwal kelas hanya tersedia Senin sampai Jumat.", "warning");
      return;
    }

    const template = weeklySchedules.find(
      (schedule) => schedule.id === templateId && schedule.dayOfWeek === dayOfWeek
    );
    if (!template) {
      showToast(`Pilih kelas yang terjadwal pada hari ${dayOfWeek}.`, "warning");
      return;
    }

    const alreadyCreated = dailySessions.some(
      (session) => session.date === date && session.templateId === template.id
    );
    if (alreadyCreated) {
      showToast("Sesi QR untuk kelas ini sudah dibuat.", "info");
      return;
    }

    const tutorName = tutors.find((tutor) => tutor.id === template.tutorId)?.name ?? "Tutor";
    const newSession: DailyClassSession = {
      id: `session-${date}-${template.id}`,
      templateId: template.id,
      date,
      dayOfWeek,
      sessionType: template.sessionType,
      timeRange: template.timeRange,
      className: template.className,
      tutorId: template.tutorId,
      tutorName,
      room: template.room,
      maxCapacity: template.maxCapacity,
      status: "scheduled",
      qrCodeToken: "",
      qrCodeActive: false,
    };

    if (!(await saveSessions([...dailySessions, newSession]))) return;
    showToast(`Sesi ${template.className} berhasil dibuat untuk ${date}.`, "success");
  };

  const toggleSessionQr = async (sessionId: string, activeState?: boolean) => {
    const session = dailySessions.find((s) => s.id === sessionId);
    if (!session) return;

    const newActiveState = activeState !== undefined ? activeState : !session.qrCodeActive;
    const updated = dailySessions.map((s) => {
      if (s.id === sessionId) {
        return {
          ...s,
          qrCodeActive: newActiveState,
          status: newActiveState ? ("active" as const) : s.status,
        };
      }
      return s;
    });

    if (!(await saveSessions(updated))) return;
    addSystemLog(
      "qr_validation",
      newActiveState ? "QR Code Absensi Diaktifkan" : "QR Code Absensi Dinonaktifkan",
      `QR Code untuk sesi ${session.className} (${session.sessionType.toUpperCase()}) ${newActiveState ? "telah diaktifkan untuk scan absensi." : "ditutup dan tidak dapat digunakan lagi."}`,
      newActiveState ? "success" : "info"
    );
    showToast(
      `QR Code sesi ${session.className} (${session.sessionType}) ${newActiveState ? "diaktifkan" : "ditutup"}`,
      newActiveState ? "success" : "info"
    );
  };

  const regenerateSessionQr = async (sessionId: string) => {
    const session = dailySessions.find((s) => s.id === sessionId);
    if (!session) return;

    const updated = dailySessions.map((s) =>
      s.id === sessionId ? { ...s, qrCodeToken: "" } : s
    );
    if (!(await saveSessions(updated))) return;
    addSystemLog(
      "qr_validation",
      "Token QR Code Diperbarui",
      `QR token baru dibuat untuk sesi ${session.className}.`,
      "info"
    );
    showToast("Token QR Code sesi berhasil di-regenerasi!", "success");
  };

  // ===================== CLASS CANCELLATION & COMPENSATION =====================
  const cancelSession = async (
    sessionId: string,
    reason: string
  ): Promise<boolean> => {
    const session = dailySessions.find((s) => s.id === sessionId);
    if (!session || (currentRole !== "admin" && currentRole !== "tutor")) return false;

    let result: Awaited<ReturnType<typeof import("@/lib/firebase-auth-client").cancelClassSession>>;
    try {
      const { cancelClassSession: cancelOnServer } = await import("@/lib/firebase-auth-client");
      result = await cancelOnServer(sessionId, reason);
    } catch (error: unknown) {
      console.error("Could not cancel class session:", error);
      showToast(
        error instanceof Error ? error.message : "Pembatalan sesi gagal disimpan.",
        "error"
      );
      return false;
    }

    const updatedSessions = dailySessions.map((item) =>
      item.id === sessionId ? result.session : item
    );
    setDailySessions(updatedSessions);
    try {
      localStorage.setItem(STORAGE_KEYS.DAILY_SESSIONS, JSON.stringify(updatedSessions));
    } catch {}

    if (result.memberQuotas.length > 0) {
      const quotaByMember = new Map(
        result.memberQuotas.map(({ id, compensationQuota }) => [id, compensationQuota])
      );
      saveMembers(
        members.map((member) =>
          quotaByMember.has(member.id)
            ? { ...member, compensationQuota: quotaByMember.get(member.id) ?? member.compensationQuota }
            : member
        ),
        false
      );
    }
    if (currentRole === "admin") {
      try {
        const { fetchAdminMembers, fetchCompensationRecords } = await import("@/lib/firebase-auth-client");
        const [memberData, records] = await Promise.all([
          fetchAdminMembers(),
          fetchCompensationRecords(),
        ]);
        setMembers(memberData.members);
        setArchivedMembers(memberData.archivedMembers);
        saveCompensation(records);
      } catch (error: unknown) {
        console.error("Could not refresh data after session cancellation:", error);
        showToast("Sesi dibatalkan, tetapi data member atau kompensasi perlu dimuat ulang.", "warning");
      }
    }

    addSystemLog(
      "compensation_calc",
      "Kompensasi Pembatalan Kelas Diberikan",
      `Sesi "${session.className}" dibatalkan. ${result.memberQuotas.length} member aktif menerima kompensasi.`,
      "warning"
    );

    showToast(
      result.alreadyCancelled
        ? `Sesi ${session.className} sudah dibatalkan sebelumnya.`
        : `Sesi ${session.className} berhasil dibatalkan. ${result.memberQuotas.length} member aktif menerima kompensasi!`,
      "warning"
    );
    return true;
  };

  // ===================== ATTENDANCE & CHECK-IN (QR VALIDATION + QUOTA AUTOMATION) =====================
  const checkInMemberByQr = async (
    sessionId: string,
    memberId: string,
    providedToken?: string,
    sessionsOverride?: DailyClassSession[]
  ): Promise<CheckInResult> => {
    if (currentRole === "member") {
      try {
        const { submitMemberQrCheckIn } = await import("@/lib/firebase-auth-client");
        const result = await submitMemberQrCheckIn(providedToken ?? "");
        if (!result.success) return result;
        if (!result.member || !result.attendance) {
          throw new Error("Respons absensi dari server tidak lengkap.");
        }

        const updatedMember = result.member;
        const attendance = result.attendance;
        const compensationRecord = result.compensationRecord;
        const updatedMembers = members.some((member) => member.id === updatedMember.id)
          ? members.map((member) => (member.id === updatedMember.id ? updatedMember : member))
          : [updatedMember, ...members];
        saveMembers(updatedMembers, false);
        saveAttendance([
          attendance,
          ...attendanceRecords.filter((record) => record.id !== attendance.id),
        ]);
        if (compensationRecord) {
          setCompensationRecords((records) => [
            compensationRecord,
            ...records.filter((record) => record.id !== compensationRecord.id),
          ]);
        }

        addSystemLog(
          "quota_automation",
          "Absensi QR Berhasil & Kuota Terpotong",
          `Member ${updatedMember.name} berhasil absensi pada sesi ${attendance.className}. Menggunakan 1 kuota ${result.quotaUsed}.`,
          "success"
        );
        showToast(result.message, "success");
        return result;
      } catch (error: unknown) {
        console.error("Could not save member QR check-in:", error);
        const message =
          error instanceof Error ? error.message : "Absensi gagal disimpan ke server.";
        showToast(message, "error");
        return { success: false, message };
      }
    }

    const session = (sessionsOverride ?? dailySessions).find((s) => s.id === sessionId);
    if (!session) {
      return { success: false, message: "Sesi kelas tidak ditemukan." };
    }

    if (session.status === "cancelled") {
      return {
        success: false,
        message: `Sesi ini telah dibatalkan (${session.cancelReason || "Tutor berhalangan"}). Tidak dapat melakukan absensi.`,
      };
    }

    if (!session.qrCodeActive) {
      return {
        success: false,
        message: "QR Code sesi ini belum dibuka atau telah ditutup oleh instruktur/admin.",
      };
    }

    if (providedToken && providedToken.trim() !== session.qrCodeToken.trim()) {
      addSystemLog(
        "qr_validation",
        "Validasi QR Gagal",
        `Kode QR tidak cocok dengan sesi ${session.className} (${session.sessionType}). Token QR yang discan: "${providedToken}".`,
        "warning"
      );
      return {
        success: false,
        message: "QR Code tidak valid atau bukan untuk sesi kelas ini (QR Pagi & Sore berbeda).",
      };
    }

    const member = members.find((m) => m.id === memberId);
    if (!member) {
      return { success: false, message: "Data member tidak ditemukan." };
    }

    // 1. Validasi Status Membership
    if (member.status !== "active") {
      addSystemLog(
        "membership_validation",
        "Validasi Membership Gagal",
        `Member ${member.name} mencoba absen tetapi statusnya adalah ${member.status.toUpperCase()}.`,
        "warning"
      );
      return {
        success: false,
        message: `Membership Anda berstatus ${member.status}. Silakan hubungi admin untuk aktivasi kembali.`,
      };
    }

    const todayStr = new Date().toISOString().split("T")[0];
    if (member.membershipValidUntil < todayStr) {
      addSystemLog(
        "membership_validation",
        "Membership Kedaluwarsa",
        `Member ${member.name} mencoba absen tetapi masa berlaku membership telah habis pada ${member.membershipValidUntil}.`,
        "warning"
      );
      return {
        success: false,
        message: `Masa berlaku membership Anda telah berakhir pada ${member.membershipValidUntil}. Silakan lakukan perpanjangan.`,
      };
    }

    // 2. Pencegahan Absensi Ganda pada sesi yang sama
    const alreadyAttended = attendanceRecords.some(
      (a) => a.sessionId === sessionId && a.memberId === memberId
    );
    if (alreadyAttended) {
      addSystemLog(
        "duplicate_prevention",
        "Pencegahan Absensi Ganda",
        `Member ${member.name} mencoba absen ganda pada sesi "${session.className}" (${session.sessionType}). Ditolak oleh sistem.`,
        "warning"
      );
      return {
        success: false,
        message: "Anda sudah melakukan absensi untuk sesi ini. Absensi ganda tidak diperbolehkan.",
      };
    }

    // 3. Kuota Otomatisasi (Prioritaskan Kuota Reguler, lalu Kuota Kompensasi)
    let quotaType: "reguler" | "kompensasi";
    let newRegular = member.regularQuota;
    let newCompensation = member.compensationQuota;

    if (member.regularQuota > 0) {
      quotaType = "reguler";
      newRegular = member.regularQuota - 1;
    } else if (member.compensationQuota > 0) {
      quotaType = "kompensasi";
      newCompensation = member.compensationQuota - 1;

      // Mark an available compensation record as used
      const compToUse = compensationRecords.find(
        (c) => c.memberId === memberId && c.status === "available"
      );
      if (compToUse) {
        const updatedComp = compensationRecords.map((c) =>
          c.id === compToUse.id
            ? { ...c, status: "used" as const, usedAt: new Date().toISOString(), usedInSessionId: sessionId }
            : c
        );
        saveCompensation(updatedComp);
      }
    } else {
      addSystemLog(
        "quota_automation",
        "Kuota Habis",
        `Member ${member.name} mencoba absen tetapi sisa kuota reguler (0) dan kompensasi (0) sudah habis.`,
        "warning"
      );
      return {
        success: false,
        message: "Kuota kelas reguler (10/bulan) dan kuota kompensasi Anda telah habis. Silakan hubungi admin.",
      };
    }

    // 4. Update member quota & attendance count
    const updatedMembers = members.map((m) => {
      if (m.id === memberId) {
        return {
          ...m,
          regularQuota: newRegular,
          compensationQuota: newCompensation,
          status: newRegular === 0 && newCompensation === 0 ? "expired" : m.status,
          totalAttended: m.totalAttended + 1,
        };
      }
      return m;
    });
    saveMembers(updatedMembers);

    // 5. Catat Kehadiran Baru
    const newRecord: AttendanceRecord = {
      id: `att-${Date.now()}`,
      sessionId: session.id,
      sessionDate: session.date,
      sessionType: session.sessionType,
      className: session.className,
      tutorName: session.tutorName,
      memberId: member.id,
      memberName: member.name,
      memberEmail: member.email,
      checkInTime: new Date().toISOString(),
      quotaTypeUsed: quotaType,
      verifiedBy: "qr_scanner",
    };
    const updatedAttendance = [newRecord, ...attendanceRecords];
    saveAttendance(updatedAttendance);

    addSystemLog(
      "quota_automation",
      "Absensi QR Berhasil & Kuota Terpotong",
      `Member ${member.name} berhasil absensi pada sesi ${session.className} (${session.sessionType}). Menggunakan 1 kuota ${quotaType.toUpperCase()} (Sisa Reguler: ${newRegular}, Sisa Kompensasi: ${newCompensation}).`,
      "success"
    );

    const checkInMessage =
      newRegular === 0 && newCompensation === 0
        ? `Absensi berhasil. Kuota ${quotaType} terakhir terpakai dan membership Anda berakhir. Hubungi admin untuk perpanjangan.`
        : `Absensi berhasil dicatat! Kuota ${quotaType} Anda terpotong 1.`;
    showToast(checkInMessage, "success");

    return {
      success: true,
      message: checkInMessage,
      quotaUsed: quotaType,
      remainingRegular: newRegular,
      remainingCompensation: newCompensation,
    };
  };

  const manualCheckIn = async (
    sessionId: string,
    memberId: string
  ): Promise<CheckInResult> => {
    try {
      const { submitManualAttendance } = await import("@/lib/firebase-auth-client");
      const result = await submitManualAttendance(sessionId, memberId);
      if (!result.success) {
        showToast(result.message, "error");
        return { success: false, message: result.message };
      }
      const updatedMember = result.member;
      const attendance = result.attendance;
      if (!updatedMember || !attendance) {
        throw new Error("Respons absensi manual dari server tidak lengkap.");
      }

      const updatedMembers = members.some((member) => member.id === updatedMember.id)
        ? members.map((member) => (member.id === updatedMember.id ? updatedMember : member))
        : [updatedMember, ...members];
      saveMembers(updatedMembers, false);
      saveAttendance([
        attendance,
        ...attendanceRecords.filter((record) => record.id !== attendance.id),
      ]);
      if (result.compensationRecord) {
        const compensationRecord = result.compensationRecord;
        setCompensationRecords((records) => [
          compensationRecord,
          ...records.filter((record) => record.id !== compensationRecord.id),
        ]);
      }

      addSystemLog(
        "quota_automation",
        "Absensi Manual Dikonfirmasi",
        `Absensi manual untuk ${updatedMember.name} pada sesi ${attendance.className}. Kuota ${result.quotaUsed} terpotong 1.`,
        "info"
      );
      showToast(result.message, "success");
      return {
        success: true,
        message: result.message,
        quotaUsed: result.quotaUsed,
        remainingRegular: result.remainingRegular,
        remainingCompensation: result.remainingCompensation,
      };
    } catch (error) {
      console.error("Could not save manual attendance:", error);
      const message =
        error instanceof Error ? error.message : "Absensi manual gagal disimpan ke server.";
      showToast(message, "error");
      return { success: false, message };
    }
  };

  // ===================== AUTOMATED SIMULATIONS =====================
  return (
    <YogaContext.Provider
      value={{
        currentRole,
        currentAdminName,
        currentTutorId,
        currentMemberId,
        currentTutor,
        currentMember,

        isAuthenticated,
        isAuthLoading,
        login,
        logout,
        updateOwnProfile,

        tutors,
        tutorsLoading,
        tutorDataError,
        refreshAdminTutors,
        updateAdminTutor,
        members,
        archivedMembers,
        membersLoading,
        memberDataError,
        refreshAdminMembers,
        weeklySchedules,
        weeklySchedulesLoading,
        dailySessions,
        refreshDailySessions,
        attendanceRecords,
        compensationRecords,
        systemLogs,

        toasts,
        showToast,
        removeToast,

        addMember,
        archiveMember,
        restoreMember,
        updateMember,
        updateMemberStatus,
        renewMembership,
        adjustMemberQuota,

        addWeeklySchedule,
        updateWeeklySchedule,
        deleteWeeklySchedule,
        generateDailySessionsForDate,
        toggleSessionQr,
        regenerateSessionQr,
        cancelSession,

        checkInMemberByQr,
        manualCheckIn,
      }}
    >
      {children}
    </YogaContext.Provider>
  );
};

export const useYoga = () => {
  const context = useContext(YogaContext);
  if (!context) {
    throw new Error("useYoga must be used within a YogaProvider");
  }
  return context;
};
