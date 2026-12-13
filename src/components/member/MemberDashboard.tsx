"use client";

import React, { useEffect, useRef, useState } from "react";
import { useYoga } from "@/context/YogaContext";
import type { AttendanceRecord } from "@/types/yoga";
import { MemberQrScanner } from "@/components/member/MemberQrScanner";
import { MemberMobileHome } from "@/components/member/MemberMobileHome";
import { MemberSchedule } from "@/components/member/MemberSchedule";
import { MemberAttendanceHistory } from "@/components/member/MemberAttendanceHistory";
import { MemberCompensation } from "@/components/member/MemberCompensation";
import { AccountSettings } from "@/components/common/AccountSettings";
import { MemberMembershipActivity } from "@/components/member/MemberMembershipActivity";
import {
  User,
  Award,
  Calendar,
  History,
  Gift,
  QrCode,
  Clock3,
  RefreshCw,
} from "lucide-react";

export type MemberSubTab =
  | "overview"
  | "qr_scan"
  | "schedule"
  | "history"
  | "compensation"
  | "profile";

interface MemberDashboardProps {
  externalTab?: MemberSubTab;
  onTabChange?: (tab: MemberSubTab) => void;
}

export const MemberDashboard: React.FC<MemberDashboardProps> = ({
  externalTab,
  onTabChange,
}) => {
  const { currentMember, attendanceRecords, isAuthLoading } = useYoga();
  const [internalTab, setInternalTab] = useState<MemberSubTab>("overview");
  const [serverAttendanceRecords, setServerAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [attendanceLoadError, setAttendanceLoadError] = useState<string | null>(null);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(false);
  const lastAttendanceRefresh = useRef(0);
  const activeTab = externalTab !== undefined ? externalTab : internalTab;

  useEffect(() => {
    if (!currentMember || isAuthLoading || activeTab !== "history") return;

    let active = true;
    let requestPending = false;
    const refreshAttendance = async (force = false) => {
      if (requestPending || document.visibilityState !== "visible") return;
      if (!force && Date.now() - lastAttendanceRefresh.current < 60_000) return;
      requestPending = true;
      setIsLoadingAttendance(true);
      setAttendanceLoadError(null);
      try {
        const { fetchMemberAttendance } = await import("@/lib/firebase-auth-client");
        const records = await fetchMemberAttendance();
        if (active) {
          setServerAttendanceRecords(records);
          lastAttendanceRefresh.current = Date.now();
        }
      } catch (error: unknown) {
        if (!active) return;
        setAttendanceLoadError(
          error instanceof Error ? error.message : "Riwayat kehadiran gagal dimuat."
        );
      } finally {
        requestPending = false;
        if (active) setIsLoadingAttendance(false);
      }
    };

    void refreshAttendance(true);
    const refreshIfStale = () => {
      if (Date.now() - lastAttendanceRefresh.current >= 60_000) {
        void refreshAttendance();
      }
    };
    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", refreshIfStale);

    return () => {
      active = false;
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", refreshIfStale);
    };
  }, [activeTab, currentMember?.id, isAuthLoading]);

  const handleTabClick = (tab: MemberSubTab) => {
    if (onTabChange) onTabChange(tab);
    else setInternalTab(tab);
  };

  if (!currentMember) {
    return (
      <div className="rounded-lg border border-prana-sand bg-prana-offwhite p-8 text-center">
        <h1 className="text-lg font-semibold text-prana-espresso">Profil member belum tersedia</h1>
        <p className="mt-2 text-sm text-prana-brown">Dashboard akan tampil setelah akun terhubung.</p>
      </div>
    );
  }

  const hasActiveMembership = currentMember.status === "active" && !currentMember.archivedAt;
  const isPendingActivation = currentMember.status === "inactive";

  const myAttendanceRecords = new Map<string, AttendanceRecord>();
  [...attendanceRecords, ...serverAttendanceRecords]
    .filter((record) => record.memberId === currentMember.id)
    .forEach((record) => myAttendanceRecords.set(record.id, record));
  const myAttendances = [...myAttendanceRecords.values()].sort((a, b) =>
    b.checkInTime.localeCompare(a.checkInTime)
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {!hasActiveMembership && (
        <section
          role="status"
          aria-labelledby="member-activation-title"
          className="flex flex-col items-start gap-4 rounded-2xl border border-prana-sand bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6"
        >
          <div className="flex items-start gap-2">
            <Clock3 aria-hidden="true" className="mt-2 h-5 w-5 shrink-0 text-prana-teal" />
            <div>
              <h2 id="member-activation-title" className="font-bold text-prana-espresso">
                {isPendingActivation ? "Akun menunggu aktivasi Admin" : "Membership belum aktif"}
              </h2>
              <p className="mt-2 text-sm leading-5 text-prana-brown">
                {isPendingActivation
                  ? "Jadwal kelas dan absensi QR tersedia setelah Admin mengaktifkan akun Anda."
                  : "Jadwal kelas dan absensi QR hanya tersedia untuk membership aktif. Hubungi Admin studio."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-prana-sand bg-prana-cream px-4 text-sm font-semibold text-prana-earth transition-colors hover:bg-prana-sand/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal focus-visible:ring-offset-2"
          >
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Periksa status
          </button>
        </section>
      )}

      <nav
        aria-label="Navigasi member"
        className="hidden items-center gap-2 overflow-x-auto border-b border-prana-sand pb-2 sm:flex"
      >
        <button
          onClick={() => handleTabClick("overview")}
          className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
            activeTab === "overview"
              ? "bg-prana-cream text-prana-earth"
              : "text-prana-brown hover:bg-prana-cream"
          }`}
        >
          <Award className="h-4 w-4" aria-hidden="true" />
          <span>Dashboard Saya</span>
        </button>
        {hasActiveMembership && (
          <>
            <button
              onClick={() => handleTabClick("qr_scan")}
              className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
                activeTab === "qr_scan"
                  ? "bg-prana-cream text-prana-earth"
                  : "text-prana-brown hover:bg-prana-cream"
              }`}
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Absensi QR Code</span>
            </button>
            <button
              onClick={() => handleTabClick("schedule")}
              className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
                activeTab === "schedule"
                  ? "bg-prana-cream text-prana-earth"
                  : "text-prana-brown hover:bg-prana-cream"
              }`}
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>Jadwal Kelas</span>
            </button>
          </>
        )}
        <button
          onClick={() => handleTabClick("history")}
          className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
            activeTab === "history"
              ? "bg-prana-cream text-prana-earth"
              : "text-prana-brown hover:bg-prana-cream"
          }`}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          <span>Riwayat Kehadiran ({myAttendances.length})</span>
        </button>
        <button
          onClick={() => handleTabClick("compensation")}
          className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
            activeTab === "compensation"
              ? "bg-prana-cream text-prana-earth"
              : "text-prana-brown hover:bg-prana-cream"
          }`}
        >
          <Gift className="h-4 w-4" aria-hidden="true" />
          <span>Kompensasi (+{currentMember.compensationQuota})</span>
        </button>
        <button
          onClick={() => handleTabClick("profile")}
          className={`flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
            activeTab === "profile"
              ? "bg-prana-cream text-prana-earth"
              : "text-prana-brown hover:bg-prana-cream"
          }`}
        >
          <User className="h-4 w-4" aria-hidden="true" />
          <span>Profil</span>
        </button>
      </nav>

      {activeTab === "overview" && <MemberMobileHome onTabChange={handleTabClick} />}
      {activeTab === "qr_scan" && hasActiveMembership && (
        <div className="mx-auto w-full max-w-[1360px]">
          <MemberQrScanner onSuccessCheckIn={() => handleTabClick("history")} />
        </div>
      )}
      {activeTab === "schedule" && hasActiveMembership && (
        <div className="mx-auto w-full max-w-[1360px]">
          <MemberSchedule />
        </div>
      )}
      {!hasActiveMembership && (activeTab === "qr_scan" || activeTab === "schedule") && (
        <p role="status" className="rounded-xl border border-prana-sand bg-white p-6 text-sm text-prana-brown">
          Jadwal kelas dan absensi QR tersedia setelah membership diaktifkan oleh Admin.
        </p>
      )}
      {activeTab === "history" && (
        <div className="mx-auto w-full max-w-[1360px]">
          <MemberAttendanceHistory
            records={myAttendances}
            totalAttended={currentMember.totalAttended}
            isLoading={isLoadingAttendance}
            error={attendanceLoadError}
          />
        </div>
      )}
      {activeTab === "compensation" && (
        <div className="mx-auto w-full max-w-[1360px]">
          <MemberCompensation />
        </div>
      )}

      {activeTab === "profile" && (
        <div className="mx-auto w-full max-w-2xl space-y-6">
          <AccountSettings />
          <MemberMembershipActivity memberId={currentMember.id} />
        </div>
      )}
    </div>
  );
};
