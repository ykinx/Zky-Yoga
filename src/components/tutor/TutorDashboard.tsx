"use client";

import React, { useEffect, useRef, useState } from "react";
import { useYoga } from "@/context/YogaContext";
import type { AttendanceRecord, DailyClassSession, DayOfWeek } from "@/types/yoga";
import { StudioQrModal } from "@/components/common/StudioQrModal";
import { ClassCancellationModal } from "@/components/admin/ClassCancellationModal";
import { AccountSettings } from "@/components/common/AccountSettings";
import { Skeleton, useDelayedSkeleton } from "@/components/common/Skeleton";
import {
  Calendar,
  Clock,
  Users,
  QrCode,
  AlertTriangle,
  CheckCircle2,
  Ban,
  Sun,
  Moon,
  History,
  MapPin,
  UserCheck,
  Settings,
  Search,
  X,
} from "lucide-react";

interface TutorDashboardProps {
  externalTab?: "jadwal" | "absensi" | "riwayat" | "pengaturan";
  onTabChange?: (tab: "jadwal" | "absensi" | "riwayat" | "pengaturan") => void;
  externalSearch?: string;
  onSearchChange?: (value: string) => void;
  onLogout?: () => void;
  isLoggingOut?: boolean;
}

export const TutorDashboard: React.FC<TutorDashboardProps> = ({
  externalTab,
  onTabChange,
  externalSearch,
  onSearchChange,
  onLogout,
  isLoggingOut,
}) => {
  const {
    currentTutor,
    dailySessions,
    weeklySchedules,
    weeklySchedulesLoading,
    attendanceRecords,
    toggleSessionQr,
    generateDailySessionsForDate,
    members,
    manualCheckIn,
    showToast,
  } = useYoga();

  const [internalTab, setInternalTab] = useState<"jadwal" | "absensi" | "riwayat" | "pengaturan">("jadwal");
  const activeTab = externalTab !== undefined ? externalTab : internalTab;

  const handleTabClick = (tab: "jadwal" | "absensi" | "riwayat" | "pengaturan") => {
    if (onTabChange) onTabChange(tab);
    else setInternalTab(tab);
  };
  const [fullscreenSession, setFullscreenSession] = useState<DailyClassSession | null>(null);
  const [cancelModalSession, setCancelModalSession] = useState<DailyClassSession | null>(null);
  const [generatingTemplateId, setGeneratingTemplateId] = useState<string | null>(null);
  const [liveAttendance, setLiveAttendance] = useState<typeof attendanceRecords>([]);
  const [liveAttendanceError, setLiveAttendanceError] = useState<string | null>(null);
  const [isLoadingLiveAttendance, setIsLoadingLiveAttendance] = useState(false);
  const [attendanceHistorySessions, setAttendanceHistorySessions] = useState<DailyClassSession[]>([]);
  const [attendanceHistoryRecords, setAttendanceHistoryRecords] = useState<AttendanceRecord[]>([]);
  const [attendanceHistoryError, setAttendanceHistoryError] = useState<string | null>(null);
  const [isLoadingAttendanceHistory, setIsLoadingAttendanceHistory] = useState(false);
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const lastLiveAttendanceRefresh = useRef(0);
  const lastTutorHistoryRefresh = useRef(0);
  const [routineDayFilter, setRoutineDayFilter] = useState("all");
  const [internalRoutineSearch, setInternalRoutineSearch] = useState("");
  const routineSearch = externalSearch ?? internalRoutineSearch;
  const setRoutineSearch = (value: string) => {
    if (onSearchChange) onSearchChange(value);
    else setInternalRoutineSearch(value);
  };
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(now);
    nextMidnight.setHours(24, 0, 1, 0);
    const timer = window.setTimeout(
      () => setToday(new Date()),
      nextMidnight.getTime() - now.getTime()
    );

    return () => window.clearTimeout(timer);
  }, [today]);

  // Filter daily sessions that belong to current tutor
  const tutorSessions = currentTutor
    ? dailySessions.filter((s) => s.tutorId === currentTutor.id)
    : [];
  const weekdays = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const assignedWeeklySchedules = weeklySchedules
    .filter((schedule) => schedule.tutorId === currentTutor?.id)
    .sort(
      (a, b) =>
        weekdays.indexOf(a.dayOfWeek) - weekdays.indexOf(b.dayOfWeek) ||
        (a.sessionType === b.sessionType ? 0 : a.sessionType === "pagi" ? -1 : 1)
    );
  const isLoadingEmptyWeeklySchedules =
    weeklySchedulesLoading && assignedWeeklySchedules.length === 0;
  const showWeeklyScheduleSkeleton = useDelayedSkeleton(isLoadingEmptyWeeklySchedules);
  const renderWeeklyScheduleSkeleton =
    isLoadingEmptyWeeklySchedules || showWeeklyScheduleSkeleton;
  const filteredRoutineSchedules =
    routineDayFilter === "all"
      ? assignedWeeklySchedules
      : assignedWeeklySchedules.filter((schedule) => schedule.dayOfWeek === routineDayFilter);
  const searchedRoutineSchedules = filteredRoutineSchedules.filter((schedule) => {
    const query = routineSearch.trim().toLocaleLowerCase("id-ID");
    if (!query) return true;
    return [
      schedule.className,
      schedule.dayOfWeek,
      schedule.sessionType,
      schedule.room,
    ].some((value) => value.toLocaleLowerCase("id-ID").includes(query));
  });

  // Active / upcoming session
  const activeSession = tutorSessions.find((s) => s.status === "active") || tutorSessions[0];

  const todayDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate()
  ).padStart(2, "0")}`;
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowDate = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(
    tomorrow.getDate()
  ).padStart(2, "0")}`;
  const dayOfWeekByIndex: Partial<Record<number, DayOfWeek>> = {
    1: "Senin",
    2: "Selasa",
    3: "Rabu",
    4: "Kamis",
    5: "Jumat",
  };
  const dateSlots = [
    { date: todayDate, dateLabel: "Hari ini", dayOfWeek: dayOfWeekByIndex[today.getDay()] },
    { date: tomorrowDate, dateLabel: "Besok", dayOfWeek: dayOfWeekByIndex[tomorrow.getDay()] },
  ].filter(
    (slot): slot is { date: string; dateLabel: string; dayOfWeek: DayOfWeek } =>
      slot.dayOfWeek !== undefined
  );
  const upcomingScheduleEntries = dateSlots.flatMap((slot) =>
    assignedWeeklySchedules
      .filter((schedule) => schedule.dayOfWeek === slot.dayOfWeek)
      .map((schedule) => ({
        schedule,
        date: slot.date,
        dateLabel: slot.dateLabel,
        session: tutorSessions.find(
          (session) => session.date === slot.date && session.templateId === schedule.id
        ),
      }))
  );
  const todayDay = dayOfWeekByIndex[today.getDay()];
  const todayTemplates = assignedWeeklySchedules.filter(
    (schedule) => schedule.dayOfWeek === todayDay
  );
  const templatesToGenerate = todayTemplates.filter(
    (template) =>
      !tutorSessions.some((session) => session.date === todayDate && session.templateId === template.id)
  );

  const [selectedSessionForAttendance, setSelectedSessionForAttendance] = useState<string>(
    activeSession?.id || tutorSessions[0]?.id || ""
  );

  const selectedSessionData =
    tutorSessions.find((s) => s.id === selectedSessionForAttendance) || activeSession;
  const attendeesForSelected = liveAttendance;
  const isLoadingEmptyLiveAttendance =
    isLoadingLiveAttendance && attendeesForSelected.length === 0;
  const showLiveAttendanceSkeleton = useDelayedSkeleton(isLoadingEmptyLiveAttendance);
  const renderLiveAttendanceSkeleton =
    isLoadingEmptyLiveAttendance || showLiveAttendanceSkeleton;

  useEffect(() => {
    const sessionId = selectedSessionData?.id;
    if (activeTab !== "absensi" || !sessionId) {
      setLiveAttendance([]);
      setLiveAttendanceError(null);
      setIsLoadingLiveAttendance(false);
      return;
    }

    let active = true;
    let requestPending = false;
    setIsLoadingLiveAttendance(true);
    setLiveAttendanceError(null);

    const refreshAttendance = async (force = false) => {
      if (requestPending || document.visibilityState !== "visible") return;
      if (
        !force &&
        Date.now() - lastLiveAttendanceRefresh.current < 15_000
      ) {
        return;
      }
      requestPending = true;
      try {
        const { fetchTutorAttendance } = await import("@/lib/firebase-auth-client");
        const records = await fetchTutorAttendance(sessionId);
        if (!active) return;
        setLiveAttendance(records);
        setLiveAttendanceError(null);
        lastLiveAttendanceRefresh.current = Date.now();
      } catch (error) {
        if (!active) return;
        setLiveAttendanceError(
          error instanceof Error ? error.message : "Data kehadiran gagal dimuat."
        );
      } finally {
        requestPending = false;
        if (active) setIsLoadingLiveAttendance(false);
      }
    };

    void refreshAttendance(true);
    const refreshIfStale = () => {
      if (Date.now() - lastLiveAttendanceRefresh.current >= 15_000) {
        void refreshAttendance();
      }
    };
    const intervalId = window.setInterval(refreshIfStale, 15_000);
    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", refreshIfStale);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [activeTab, selectedSessionData?.id]);

  useEffect(() => {
    if (activeTab !== "riwayat") return;

    let active = true;
    let requestPending = false;
    const refreshHistory = async (force = false) => {
      if (requestPending || document.visibilityState !== "visible") return;
      if (!force && Date.now() - lastTutorHistoryRefresh.current < 60_000) return;
      requestPending = true;
      setIsLoadingAttendanceHistory(true);
      setAttendanceHistoryError(null);
      try {
        const { fetchTutorAttendanceHistory } = await import("@/lib/firebase-auth-client");
        const { sessions, records } = await fetchTutorAttendanceHistory();
        if (!active) return;
        setAttendanceHistorySessions(sessions);
        setAttendanceHistoryRecords(records);
        lastTutorHistoryRefresh.current = Date.now();
      } catch (error: unknown) {
        if (!active) return;
        setAttendanceHistoryError(
          error instanceof Error ? error.message : "Riwayat kehadiran gagal dimuat."
        );
      } finally {
        requestPending = false;
        if (active) setIsLoadingAttendanceHistory(false);
      }
    };

    void refreshHistory(true);
    const refreshIfStale = () => {
      if (Date.now() - lastTutorHistoryRefresh.current >= 60_000) {
        void refreshHistory();
      }
    };
    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", refreshIfStale);

    return () => {
      active = false;
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [activeTab]);

  const attendanceBySession = new Map<string, AttendanceRecord[]>();
  attendanceHistoryRecords.forEach((record) => {
    const records = attendanceBySession.get(record.sessionId) ?? [];
    records.push(record);
    attendanceBySession.set(record.sessionId, records);
  });
  const attendanceHistoryEntries = attendanceHistorySessions
    .filter((session) => session.date <= todayDate && session.status !== "cancelled")
    .sort((a, b) => b.date.localeCompare(a.date) || b.timeRange.localeCompare(a.timeRange))
    .map((session) => ({
      session,
      attendees: attendanceBySession.get(session.id) ?? [],
    }));
  const filteredAttendanceHistoryEntries = attendanceHistoryEntries.filter(({ session, attendees }) => {
    const matchesDate =
      (!historyStartDate || session.date >= historyStartDate) &&
      (!historyEndDate || session.date <= historyEndDate);
    const query = historySearch.trim().toLocaleLowerCase("id-ID");
    const matchesSearch =
      !query ||
      session.className.toLocaleLowerCase("id-ID").includes(query) ||
      attendees.some((attendee) => attendee.memberName.toLocaleLowerCase("id-ID").includes(query));
    return matchesDate && matchesSearch;
  });
  const isLoadingEmptyAttendanceHistory =
    isLoadingAttendanceHistory && attendanceHistoryEntries.length === 0;
  const showAttendanceHistorySkeleton = useDelayedSkeleton(isLoadingEmptyAttendanceHistory);
  const renderAttendanceHistorySkeleton =
    isLoadingEmptyAttendanceHistory || showAttendanceHistorySkeleton;

  const handleGenerateTodaySession = async (templateId: string) => {
    setGeneratingTemplateId(templateId);
    try {
      await generateDailySessionsForDate(todayDate, templateId);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "QR sesi gagal dibuat.", "error");
    } finally {
      setGeneratingTemplateId(null);
    }
  };

  // Quick manual assistance by tutor
  const [selectedMemberToAssist, setSelectedMemberToAssist] = useState("");

  const handleTutorManualCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSessionForAttendance || !selectedMemberToAssist) return;
    const result = await manualCheckIn(selectedSessionForAttendance, selectedMemberToAssist);
    if (result.success) setSelectedMemberToAssist("");
  };

  const tutorName = currentTutor?.name.trim() || "Tutor";

  if (!currentTutor) {
    return (
      <div className="rounded-lg border border-prana-sand bg-prana-offwhite p-8 text-center">
        <h1 className="text-lg font-semibold text-prana-espresso">Profil tutor belum tersedia</h1>
        <p className="mt-2 text-sm text-prana-brown">Profil akan tampil setelah akun terhubung.</p>
      </div>
    );
  }

  return (
    <div className="min-w-0 w-full space-y-6 sm:space-y-6">
      <section className="relative space-y-4 overflow-hidden rounded-3xl border border-[#E8E2D9] bg-gradient-to-br from-[#FDFBF7] via-[#FDFBF7] to-[#F3E5D8] p-4 shadow-[0_2px_12px_-2px_rgba(71,55,38,0.04)] sm:space-y-2 sm:bg-gradient-to-r sm:p-6 sm:shadow-[0_4px_20px_-4px_rgba(71,55,38,0.05)]">
        <svg
          className="pointer-events-none absolute -right-3 -top-2 h-36 w-36 text-[#7A593E]/10 sm:right-0 sm:top-0 sm:h-full sm:w-80"
          viewBox="0 0 320 180"
          fill="none"
          aria-hidden="true"
        >
          <path d="M270 180C250 120 275 55 320 20" stroke="currentColor" strokeWidth="2" />
          <path d="M262 110C225 102 205 78 208 52C236 55 256 78 262 110Z" fill="currentColor" />
          <path d="M275 72C298 48 315 45 325 50C318 75 298 82 275 72Z" fill="currentColor" />
          <path d="M265 148C232 145 212 128 210 105C235 105 255 122 265 148Z" fill="currentColor" />
          <circle cx="195" cy="35" r="28" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
        </svg>

        <div className="relative z-10 flex min-w-0 flex-col gap-4 sm:gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4 sm:items-center sm:gap-6">
            <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#E8E2D9] bg-gradient-to-br from-[#F7EFE6] to-[#EDE3D5] shadow-[0_2px_12px_-2px_rgba(71,55,38,0.04)] sm:flex sm:h-[74px] sm:w-[74px]">
              {currentTutor.avatarUrl ? (
                <img
                  src={currentTutor.avatarUrl}
                  alt={tutorName}
                  className="h-full w-full rounded-2xl object-cover"
                />
              ) : (
                <span className="font-heading text-xl font-bold text-[#634832]">
                  {tutorName.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="relative z-10 mb-2 flex flex-wrap items-center gap-2 sm:gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#E8CEB7]/80 bg-[#F3E5D8]/90 p-2 text-[11px] font-semibold text-[#7A593E] sm:p-4 sm:text-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#634832] sm:hidden" />
                  <Calendar className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
                  {today.toLocaleDateString("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </span>
                <span className="inline-flex rounded-full border border-[#E8E2D9] bg-white/90 p-2 text-[11px] font-semibold text-[#5A5248] sm:p-4 sm:text-xs">
                  Portal pengajar
                </span>
              </div>
              <h1 className="relative z-10 break-words font-heading text-xl font-extrabold leading-snug tracking-tight text-[#2C2621] sm:text-2xl sm:leading-normal lg:text-[26px]">
                Selamat datang, {tutorName}
              </h1>
              <p className="relative z-10 mt-2 text-xs text-[#6E6559] sm:mt-2 sm:text-sm">
                Kelola jadwal mengajar dan pantau kehadiran kelas Anda.
              </p>
            </div>
          </div>

          <div className="relative z-10 grid min-w-0 shrink-0 grid-cols-2 gap-2 pt-2 sm:gap-4 sm:pt-2 lg:w-auto">
            <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7]/95 p-4 shadow-[0_2px_12px_-2px_rgba(71,55,38,0.04)] sm:min-w-[185px] sm:justify-between sm:p-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8CEB7]/70 bg-[#F3E5D8]/70 text-[#7A593E]">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <strong className="block font-heading text-lg leading-none tabular-nums text-[#2C2621] sm:text-xl">
                    {assignedWeeklySchedules.length}
                  </strong>
                  <span className="mt-2 block truncate text-[11px] font-medium leading-tight text-[#6E6559]">Jadwal Rutin</span>
                </div>
              </div>
              <span className="hidden h-7 w-7 shrink-0 rounded-full border-[3px] border-[#E5DFD5] border-r-[#476B58] border-b-[#476B58] sm:block" aria-hidden="true" />
            </div>
            <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7]/95 p-4 shadow-[0_2px_12px_-2px_rgba(71,55,38,0.04)] sm:min-w-[195px] sm:gap-2 sm:p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8CEB7]/70 bg-[#F3E5D8]/70 text-[#7A593E]">
                <QrCode className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <strong className="block font-heading text-lg leading-none tabular-nums text-[#2C2621] sm:text-xl">
                  {upcomingScheduleEntries.length}
                </strong>
                <span className="mt-2 block break-words text-[11px] font-medium leading-tight text-[#6E6559]">Jadwal hari ini &amp; besok</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <nav aria-label="Menu utama portal pengajar" className="no-scrollbar hidden items-center gap-2 overflow-x-auto pb-2 sm:flex">
        <button
          onClick={() => handleTabClick("jadwal")}
          aria-current={activeTab === "jadwal" ? "page" : undefined}
          className={`flex h-10 shrink-0 items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] sm:text-sm ${
            activeTab === "jadwal"
              ? "border-[#476B58] bg-[#476B58] text-white shadow-sm"
              : "border-[#E8E2D9] bg-[#FDFBF7] text-[#4A433B] hover:bg-[#F5F0E8]"
          }`}
        >
          <Calendar className="h-4 w-4" aria-hidden="true" />
          <span>Jadwal</span>
        </button>

        <button
          onClick={() => handleTabClick("absensi")}
          aria-current={activeTab === "absensi" ? "page" : undefined}
          className={`flex h-10 shrink-0 items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] sm:text-sm ${
            activeTab === "absensi"
              ? "border-[#476B58] bg-[#476B58] text-white shadow-sm"
              : "border-[#E8E2D9] bg-[#FDFBF7] text-[#4A433B] hover:bg-[#F5F0E8]"
          }`}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>Absensi</span>
        </button>

        <button
          onClick={() => handleTabClick("riwayat")}
          aria-current={activeTab === "riwayat" ? "page" : undefined}
          className={`flex h-10 shrink-0 items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] sm:text-sm ${
            activeTab === "riwayat"
              ? "border-[#476B58] bg-[#476B58] text-white shadow-sm"
              : "border-[#E8E2D9] bg-[#FDFBF7] text-[#4A433B] hover:bg-[#F5F0E8]"
          }`}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          <span>Riwayat</span>
        </button>
        <button
          onClick={() => handleTabClick("pengaturan")}
          aria-current={activeTab === "pengaturan" ? "page" : undefined}
          className={`flex h-10 shrink-0 items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] sm:text-sm ${
            activeTab === "pengaturan"
              ? "border-[#476B58] bg-[#476B58] text-white shadow-sm"
              : "border-[#E8E2D9] bg-[#FDFBF7] text-[#4A433B] hover:bg-[#F5F0E8]"
          }`}
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
          <span>Profil</span>
        </button>
      </nav>

      {activeTab === "pengaturan" && (
        <AccountSettings onLogout={onLogout} isLoggingOut={isLoggingOut} />
      )}

      {/* TAB 1: Jadwal Mengajar & Pembatalan Kelas */}
      {activeTab === "jadwal" && (
        <div className="grid min-w-0 items-start gap-6 lg:grid-cols-12">
          <aside className="order-3 min-w-0 space-y-2 bg-transparent p-2 lg:order-2 lg:col-span-4 lg:row-span-2 lg:row-start-1 lg:space-y-4 lg:rounded-3xl lg:border lg:border-[#E8E2D9] lg:bg-[#FDFBF7] lg:p-6 lg:shadow-[0_4px_20px_-4px_rgba(71,55,38,0.05)]">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-heading text-[15px] font-bold text-[#2C2621] lg:text-base">Jadwal rutin yang ditugaskan</h3>
                <p className="mt-2 text-[11px] leading-relaxed text-[#6E6559] lg:text-xs">
                  Semua jadwal mingguan yang diberikan admin untuk Anda.
                </p>
              </div>
              {!weeklySchedulesLoading && (
                <span className="shrink-0 pt-2 text-xs font-bold text-[#4A433B]">
                  {searchedRoutineSchedules.length} jadwal
                </span>
              )}
            </div>

            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-2 lg:flex-wrap lg:gap-2 lg:overflow-visible lg:px-2 lg:pb-2">
              {["all", ...weekdays].map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setRoutineDayFilter(day)}
                  aria-pressed={routineDayFilter === day}
                  className={`min-h-9 shrink-0 rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#634832] lg:min-h-11 lg:rounded-xl lg:px-4 ${
                    routineDayFilter === day
                      ? "border-[#634832] bg-[#634832] text-white"
                      : "border-[#E8E2D9] bg-[#FDFBF7] text-[#4A433B] hover:bg-[#F3E5D8] lg:border-transparent lg:bg-[#F5F0E8]"
                  }`}
                >
                  {day === "all" ? "Semua" : day}
                </button>
              ))}
            </div>

            {!onSearchChange && <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown"
                aria-hidden="true"
              />
              <input
                type="search"
                value={routineSearch}
                onChange={(event) => setRoutineSearch(event.target.value)}
                placeholder="Cari kelas atau hari..."
                aria-label="Cari jadwal rutin"
                className="h-9 w-full rounded-xl border border-[#E8E2D9] bg-[#F5F0E8]/80 pl-9 pr-10 text-xs text-[#2C2621] placeholder:text-[#8C8275] focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58]/20"
              />
              {routineSearch && (
                <button
                  type="button"
                  onClick={() => setRoutineSearch("")}
                  aria-label="Hapus pencarian jadwal"
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-prana-brown hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>}

            {renderWeeklyScheduleSkeleton ? (
              <div
                role={showWeeklyScheduleSkeleton ? "status" : undefined}
                aria-label={showWeeklyScheduleSkeleton ? "Memuat jadwal Anda" : undefined}
                aria-hidden={!showWeeklyScheduleSkeleton}
                className={`mt-4 space-y-2 transition-opacity duration-100 motion-reduce:transition-none ${
                  showWeeklyScheduleSkeleton ? "opacity-100" : "opacity-0"
                }`}
              >
                {Array.from({ length: 3 }, (_, index) => (
                  <article key={index} className="space-y-2 rounded-2xl border border-[#E8E2D9] bg-[#F5F0E8]/75 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-7 w-14 rounded-full" />
                    </div>
                    <div className="flex justify-between gap-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-4 w-20" />
                    </div>
                    <Skeleton className="h-3 w-28" />
                  </article>
                ))}
              </div>
            ) : assignedWeeklySchedules.length === 0 ? (
              <p className="mt-4 rounded-xl bg-prana-cream p-4 text-sm text-prana-brown">
                Belum ada jadwal mingguan yang ditugaskan. Hubungi admin untuk menetapkan jadwal Anda.
              </p>
            ) : (
              <div className="space-y-2 lg:max-h-[36rem] lg:overflow-y-auto lg:pr-2">
                {filteredRoutineSchedules.length === 0 ? (
                  <p className="rounded-xl bg-prana-cream p-4 text-sm text-prana-brown">
                    Tidak ada jadwal untuk hari {routineDayFilter}.
                  </p>
                ) : searchedRoutineSchedules.length === 0 ? (
                  <p className="rounded-xl bg-prana-cream p-4 text-sm text-prana-brown">
                    Tidak ada jadwal yang cocok dengan pencarian.
                  </p>
                ) : searchedRoutineSchedules.map((schedule) => (
                  <article
                    key={schedule.id}
                    className="space-y-2 rounded-2xl border border-[#E8E2D9] bg-[#F5F0E8]/75 p-4 transition-colors hover:border-[#C3D9CE] hover:bg-white"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <p className="min-w-0 break-words font-heading text-[13px] font-bold leading-snug text-[#2C2621]">
                        {schedule.className}
                      </p>
                      <span className="shrink-0 rounded-full bg-[#F3E5D8] p-2 font-heading text-[11px] font-semibold capitalize text-[#7A593E]">
                        {schedule.sessionType}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 text-[11px] text-[#5A5248]">
                      <span className="min-w-0">{schedule.dayOfWeek} · {schedule.timeRange}</span>
                      <span className="min-w-0 max-w-[48%] truncate text-right">{schedule.room}</span>
                    </div>
                    <p className="text-[11px] text-[#7D7366]">
                      Kapasitas maks. {schedule.maxCapacity} peserta
                    </p>
                  </article>
                ))}
              </div>
            )}
          </aside>

          <section className="order-1 min-w-0 space-y-2 rounded-3xl border border-[#E8E2D9] bg-[#F3E5D8]/60 p-4 shadow-[0_2px_12px_-2px_rgba(71,55,38,0.04)] sm:space-y-4 sm:p-6 lg:order-1 lg:col-span-8 lg:row-start-1">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2">
                <span className="mt-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8CEB7] bg-[#F3E5D8] text-[#7A593E]">
                  <QrCode className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                <h3 className="font-heading text-base font-bold text-[#2C2621]">QR untuk jadwal hari ini</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#6E6559]">
                  Buat sesi dari jadwal Anda, lalu buka absensi agar member dapat memindai QR.
                </p>
                </div>
              </div>
            </div>

            {todayTemplates.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7]/90 p-4 sm:px-4">
                <span className="text-xs text-[#6E6559]">Tidak ada jadwal mengajar Anda hari ini.</span>
                <span className="hidden items-center gap-2 rounded-full border border-[#C3D9CE]/70 bg-[#F2F6F4] p-2 text-[11px] font-medium text-[#385546] sm:inline-flex">
                  Hari Libur Mengajar
                </span>
              </div>
            ) : templatesToGenerate.length === 0 ? (
              <p className="mt-4 rounded-xl bg-prana-cream p-4 text-xs text-prana-earth">
                Semua sesi dari jadwal hari ini sudah dibuat. Buka absensi QR pada kartu sesi di bawah.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-prana-sand">
                {templatesToGenerate.map((template) => (
                  <div
                    key={template.id}
                    className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-prana-espresso">
                        {template.className}
                      </p>
                      <p className="mt-2 break-words text-xs text-prana-brown">
                        {template.sessionType} · {template.timeRange} · {template.room}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={generatingTemplateId !== null}
                      onClick={() => void handleGenerateTodaySession(template.id)}
                      className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-[#476B58] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#385546] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <QrCode className="h-4 w-4" />
                      {generatingTemplateId === template.id ? "Membuat..." : "Buat QR"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="order-2 min-w-0 space-y-2 lg:col-span-8 lg:row-start-2 lg:space-y-4">
            <div className="flex items-end justify-between gap-2 px-2">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#2C2621]">
                  Jadwal mengajar Anda
                </h2>
                <p className="mt-2 text-xs text-[#6E6559]">
                  Sesi pagi dan sore yang ditugaskan kepada Anda.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#5A5248]">
                {upcomingScheduleEntries.length} jadwal
              </span>
            </div>

          {upcomingScheduleEntries.length === 0 ? (
            <p className="rounded-2xl border border-prana-sand bg-white p-6 text-center text-sm text-prana-brown">
              Tidak ada jadwal mengajar untuk hari ini atau besok.
            </p>
          ) : (
          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
            {upcomingScheduleEntries.map(({ schedule, date, dateLabel, session }) => {
              const entry = session ?? schedule;
              const attendees = session
                ? attendanceRecords.filter((attendance) => attendance.sessionId === session.id)
                : [];
              const isMorning = entry.sessionType === "pagi";
              const canManageSession = Boolean(session && date === todayDate);
              const isCancelled = session?.status === "cancelled";

              return (
                <div
                  key={`${date}-${schedule.id}`}
                  className={`flex flex-col justify-between rounded-3xl border bg-[#FDFBF7] p-4 shadow-[0_2px_12px_-2px_rgba(71,55,38,0.04)] transition-colors sm:p-6 sm:shadow-[0_4px_20px_-4px_rgba(71,55,38,0.05)] ${
                    session?.status === "active"
                      ? "border-[#5C8570]"
                      : isCancelled
                      ? "border-rose-200 bg-rose-50/50"
                      : "border-[#E8E2D9]"
                  }`}
                >
                  <div>
                    {/* Header */}
                    <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span
                          className="inline-flex items-center gap-2 rounded-full bg-[#F3E5D8] p-2 text-[10px] font-bold uppercase tracking-wider text-[#7A593E]"
                        >
                          {isMorning ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                          Sesi {entry.sessionType}
                        </span>
                        <span className="text-xs font-semibold text-[#5A5248]">
                          {dateLabel} · {entry.dayOfWeek}
                        </span>
                      </div>

                      <span
                        className={`max-w-full rounded-full p-2 text-[10px] font-bold leading-tight uppercase tracking-wide sm:text-right ${
                          session?.status === "active"
                            ? "border border-[#C3D9CE] bg-[#F2F6F4] text-[#385546]"
                            : isCancelled
                            ? "bg-rose-100 text-rose-800 border border-rose-200"
                            : "border border-[#E8CEB7]/70 bg-[#F3E5D8]/80 text-[#7A593E]"
                        }`}
                      >
                        {session?.status === "active"
                          ? "Berlangsung (QR Aktif)"
                          : isCancelled
                          ? "Dibatalkan"
                          : session
                          ? "Terjadwal"
                          : dateLabel === "Hari ini"
                          ? "Sesi belum dibuat"
                          : "Jadwal besok"}
                      </span>
                    </div>

                    {/* Class Title */}
                    <h3 className="break-words font-heading text-lg font-bold leading-snug text-[#2C2621]">
                      {entry.className}
                    </h3>

                    {/* Details */}
                    <div className="mt-2 space-y-2 text-sm text-prana-brown">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-prana-brown/70" />
                        <span className="font-mono text-prana-earth font-medium">
                          {entry.timeRange}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-prana-brown/70" />
                        <span>{entry.room}</span>
                      </div>
                      {session ? (
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-prana-brown/70" />
                          <span>
                            Kehadiran:{" "}
                            <strong className="text-prana-earth font-mono">
                              {attendees.length} / {entry.maxCapacity} Peserta
                            </strong>
                          </span>
                        </div>
                      ) : (
                        <p className="text-xs">
                          {dateLabel === "Hari ini"
                            ? "Buat sesi melalui panel QR hari ini."
                            : "Sesi dan QR absensi dibuat pada hari jadwal."}
                        </p>
                      )}
                    </div>

                    {/* Cancellation reason if any */}
                    {isCancelled && (
                      <div className="mt-2 p-4 bg-rose-100/70 rounded-xl text-xs text-rose-800">
                        <div className="font-bold mb-2">Alasan Pembatalan:</div>
                        <p className="text-[11px] leading-relaxed">{session?.cancelReason}</p>
                      </div>
                    )}
                  </div>

                  {/* Actions for Tutor */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E8E2D9] pt-4">
                    {isCancelled ? (
                      <div className="text-xs text-[#6E6559]">Kelas sudah dibatalkan</div>
                    ) : canManageSession && session ? (
                      <>
                        <button
                          onClick={() => toggleSessionQr(session.id)}
                          className={`min-h-10 flex-1 rounded-xl px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] ${
                            session.qrCodeActive
                              ? "border border-[#E8E2D9] bg-[#F5F0E8] text-[#6E6559] hover:bg-[#F3E5D8]"
                              : "bg-[#476B58] text-white hover:bg-[#385546]"
                          }`}
                        >
                          {session.qrCodeActive ? "Tutup Absensi" : "Buka Absensi QR"}
                        </button>

                        <button
                          onClick={() => setFullscreenSession(session)}
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] text-[#634832] transition-colors hover:bg-[#F5F0E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58]"
                          title="Tampilkan QR Studio Fullscreen"
                        >
                          <QrCode className="w-4 h-4 text-prana-earth" />
                        </button>

                        <button
                          onClick={() => setCancelModalSession(session)}
                          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700"
                          title="Batalkan Kelas Ini"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Batalkan</span>
                        </button>
                      </>
                    ) : (
                      <div className="text-xs text-[#6E6559]">
                        {dateLabel === "Besok"
                          ? "Aksi sesi tersedia pada hari jadwal."
                          : "Buat sesi melalui panel QR hari ini."}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}
          </section>
        </div>
      )}

      {/* TAB 2: Daftar Kehadiran & Monitor Peserta Kelas Live */}
      {activeTab === "absensi" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left Col: Pilih Sesi */}
          <section className="space-y-4 rounded-3xl border border-prana-sand bg-white p-4 sm:p-6">
            <h3 className="text-lg font-semibold text-prana-espresso">
              Pilih Sesi yang Diajar
            </h3>
            <div className="space-y-2">
              {tutorSessions.map((session) => {
                const count =
                  activeTab === "absensi" && selectedSessionData?.id === session.id
                    ? liveAttendance.length
                    : attendanceRecords.filter((a) => a.sessionId === session.id).length;
                const isSelected = selectedSessionForAttendance === session.id;

                return (
                  <button
                    key={session.id}
                    onClick={() => setSelectedSessionForAttendance(session.id)}
                    className={`w-full rounded-2xl border p-4 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
                      isSelected
                        ? "border-prana-teal bg-prana-cream"
                        : "border-prana-sand bg-white hover:bg-prana-offwhite"
                    }`}
                  >
                    <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 break-words font-bold text-prana-espresso">{session.className}</span>
                      <span
                        className="rounded-md bg-prana-cream p-2 text-[11px] font-bold uppercase text-prana-earth"
                      >
                        {session.sessionType}
                      </span>
                    </div>
                    <div className="text-[11px] text-prana-brown">
                      {session.dayOfWeek}, {session.timeRange}
                    </div>
                    <div className="mt-2 flex items-center justify-between border-t border-prana-sand pt-2 text-xs">
                      <span>Peserta Hadir:</span>
                      <strong className="tabular-nums text-prana-teal">
                        {count} / {session.maxCapacity} Orang
                      </strong>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right 2 Cols: Daftar Peserta & Bantuan Absensi */}
          <section className="flex flex-col justify-between rounded-3xl border border-prana-sand bg-white p-4 sm:p-6 lg:col-span-2">
            <div>
              <div className="mb-4 flex flex-col items-start gap-2 border-b border-prana-sand pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h3 className="break-words text-lg font-semibold text-prana-espresso">
                    Daftar Member yang Melakukan Absensi
                  </h3>
                  <p className="mt-2 text-sm text-prana-brown">
                    Sesi: <strong>{selectedSessionData?.className}</strong> (
                    {selectedSessionData?.dayOfWeek}, {selectedSessionData?.timeRange})
                  </p>
                </div>
                <span
                  aria-live="polite"
                  className="shrink-0 rounded-full border border-prana-sand bg-prana-cream p-4 text-xs font-semibold text-prana-earth"
                >
                  {attendeesForSelected.length} Hadir
                </span>
              </div>

              {/* Attendee List */}
              {liveAttendanceError && (
                <p role="alert" className="mb-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                  Kehadiran gagal diperbarui: {liveAttendanceError}
                </p>
              )}
              <div className="max-h-80 space-y-2 overflow-y-auto">
                {renderLiveAttendanceSkeleton ? (
                  <div
                    role={showLiveAttendanceSkeleton ? "status" : undefined}
                    aria-label={showLiveAttendanceSkeleton ? "Memuat kehadiran sesi" : undefined}
                    aria-hidden={!showLiveAttendanceSkeleton}
                    className={`space-y-2 transition-opacity duration-100 motion-reduce:transition-none ${
                      showLiveAttendanceSkeleton ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    {Array.from({ length: 2 }, (_, index) => (
                      <div key={index} className="flex items-center justify-between gap-2 rounded-2xl border border-prana-sand bg-prana-offwhite p-4">
                        <div className="flex min-w-0 items-center gap-2">
                          <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                          <div className="space-y-2">
                            <Skeleton className="h-4 w-32" />
                            <Skeleton className="h-3 w-24" />
                          </div>
                        </div>
                        <Skeleton className="h-7 w-16 shrink-0 rounded-full" />
                      </div>
                    ))}
                  </div>
                ) : attendeesForSelected.length === 0 && !liveAttendanceError ? (
                  <div className="py-12 text-center text-sm text-prana-brown">
                    Belum ada member yang scan QR sesi ini. Daftar diperbarui otomatis.
                  </div>
                ) : attendeesForSelected.length > 0 ? (
                  attendeesForSelected.map((att, idx) => (
                    <div
                      key={att.id}
                      className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-prana-sand bg-prana-offwhite p-4 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-prana-cream font-mono text-xs font-bold text-prana-earth">
                          {idx + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="break-words font-bold text-prana-espresso">{att.memberName}</div>
                          <div className="mt-2 text-xs text-prana-brown">
                            Waktu Scan: {new Date(att.checkInTime).toLocaleTimeString("id-ID")}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full p-2 text-[11px] font-bold uppercase ${
                            att.quotaTypeUsed === "reguler"
                              ? "bg-prana-cream text-prana-teal"
                              : "bg-prana-sand text-prana-earth"
                          }`}
                        >
                          -{att.quotaTypeUsed}
                        </span>
                        <span className="flex items-center gap-2 text-xs font-semibold text-prana-earth">
                          <CheckCircle2 className="h-4 w-4" /> Hadir
                        </span>
                      </div>
                    </div>
                  ))
                ) : null}
              </div>
            </div>

            {/* Quick Assistance: Absensi Manual oleh Tutor */}
            {selectedSessionData && selectedSessionData.status !== "cancelled" && (
              <form
                onSubmit={handleTutorManualCheckIn}
                className="mt-6 space-y-2 rounded-2xl border border-prana-sand bg-prana-cream p-4"
              >
                <div className="flex items-start gap-2 text-sm font-semibold text-prana-espresso">
                  <UserCheck className="h-4 w-4 text-prana-teal" aria-hidden="true" />
                  <span className="min-w-0 break-words">Bantuan Absensi Manual Tutor (Jika HP Member Bermasalah)</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={selectedMemberToAssist}
                    onChange={(e) => setSelectedMemberToAssist(e.target.value)}
                    className="min-h-11 flex-1 rounded-xl border border-prana-sand bg-white px-4 text-base"
                  >
                    <option value="">-- Pilih Member yang Hadir di Studio --</option>
                    {members
                      .filter((m) => m.status === "active")
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (Sisa Kuota: {m.regularQuota} Reguler • +{m.compensationQuota} Komp)
                        </option>
                      ))}
                  </select>
                  <button
                    type="submit"
                    disabled={!selectedMemberToAssist}
                    className="min-h-11 shrink-0 rounded-xl bg-prana-teal px-4 text-sm font-semibold text-white transition-colors hover:bg-prana-earth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Catat Hadir
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {activeTab === "riwayat" && (
        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-prana-espresso">
              Riwayat Kehadiran Kelas
            </h2>
            <p className="mt-2 text-sm text-prana-brown">
              Daftar sesi yang Anda ajar dan member yang hadir.
            </p>
          </div>

          {attendanceHistoryError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              Riwayat gagal dimuat: {attendanceHistoryError}
            </p>
          )}

          <section className="grid gap-2 rounded-2xl border border-prana-sand bg-white p-4 sm:grid-cols-3">
            <div>
              <label htmlFor="tutor-history-start-date" className="mb-2 block text-sm font-medium text-prana-espresso">
                Dari tanggal
              </label>
              <input
                id="tutor-history-start-date"
                type="date"
                value={historyStartDate}
                onChange={(event) => setHistoryStartDate(event.target.value)}
                className="min-h-11 w-full rounded-lg border border-prana-sand bg-white px-4 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
              />
            </div>
            <div>
              <label htmlFor="tutor-history-end-date" className="mb-2 block text-sm font-medium text-prana-espresso">
                Sampai tanggal
              </label>
              <input
                id="tutor-history-end-date"
                type="date"
                value={historyEndDate}
                onChange={(event) => setHistoryEndDate(event.target.value)}
                className="min-h-11 w-full rounded-lg border border-prana-sand bg-white px-4 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
              />
            </div>
            <div>
              <label htmlFor="tutor-history-search" className="mb-2 block text-sm font-medium text-prana-espresso">
                Cari kelas atau member
              </label>
              <input
                id="tutor-history-search"
                type="search"
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
                className="min-h-11 w-full rounded-lg border border-prana-sand bg-white px-4 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
              />
            </div>
            {historyStartDate && historyEndDate && historyStartDate > historyEndDate && (
              <p role="alert" className="text-sm font-medium text-rose-800 sm:col-span-3">
                Tanggal mulai tidak boleh melewati tanggal akhir.
              </p>
            )}
          </section>

          {renderAttendanceHistorySkeleton ? (
            <div
              role={showAttendanceHistorySkeleton ? "status" : undefined}
              aria-label={showAttendanceHistorySkeleton ? "Memuat riwayat kehadiran" : undefined}
              aria-hidden={!showAttendanceHistorySkeleton}
              className={`divide-y divide-prana-sand overflow-hidden rounded-3xl border border-prana-sand bg-white transition-opacity duration-100 motion-reduce:transition-none ${
                showAttendanceHistorySkeleton ? "opacity-100" : "opacity-0"
              }`}
            >
              {Array.from({ length: 3 }, (_, index) => (
                <article key={index} className="space-y-2 p-4 sm:p-6">
                  <div className="flex justify-between gap-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  <Skeleton className="h-4 w-56" />
                  <Skeleton className="h-10 w-full" />
                </article>
              ))}
            </div>
          ) : attendanceHistoryEntries.length === 0 && !attendanceHistoryError ? (
            <p className="rounded-2xl border border-prana-sand bg-white p-6 text-center text-sm text-prana-brown">
              Belum ada riwayat sesi mengajar.
            </p>
          ) : filteredAttendanceHistoryEntries.length === 0 && !attendanceHistoryError ? (
            <p className="rounded-2xl border border-prana-sand bg-white p-6 text-center text-sm text-prana-brown">
              Tidak ada sesi yang cocok dengan filter.
            </p>
          ) : (
            <div className="divide-y divide-prana-sand overflow-hidden rounded-3xl border border-prana-sand bg-white">
              {filteredAttendanceHistoryEntries.map(({ session, attendees }) => (
                <article key={session.id} className="p-4 even:bg-prana-offwhite sm:p-6">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="text-sm font-bold text-prana-espresso">{session.className}</p>
                      <p className="mt-2 text-xs text-prana-brown">
                        {session.dayOfWeek},{" "}
                        {new Date(`${session.date}T12:00:00`).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                        {" · "}
                        {session.timeRange}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-prana-earth">
                      {attendees.length} member hadir
                    </span>
                  </div>

                  {attendees.length > 0 ? (
                    <ul className="mt-2 divide-y divide-prana-sand/70">
                      {attendees.map((attendee) => (
                        <li
                          key={attendee.id}
                          className="flex items-center justify-between gap-2 py-2 text-sm"
                        >
                          <span className="font-medium text-prana-espresso">
                            {attendee.memberName}
                          </span>
                          <span className="shrink-0 text-xs text-prana-brown">
                            {new Date(attendee.checkInTime).toLocaleTimeString("id-ID", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-prana-brown">Belum ada member yang hadir.</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modals */}
      {fullscreenSession && (
        <StudioQrModal
          session={fullscreenSession}
          onClose={() => setFullscreenSession(null)}
        />
      )}

      {cancelModalSession && (
        <ClassCancellationModal
          session={cancelModalSession}
          onClose={() => setCancelModalSession(null)}
        />
      )}
    </div>
  );
};