"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useYoga } from "@/context/YogaContext";
import { Navbar } from "@/components/common/Navbar";
import { AccountSettings } from "@/components/common/AccountSettings";
import { ToastContainer } from "@/components/common/ToastContainer";
import { Skeleton, useDelayedSkeleton } from "@/components/common/Skeleton";

// Admin Views
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminSidebar, type AdminTab } from "@/components/admin/AdminSidebar";
import { MemberManagement } from "@/components/admin/MemberManagement";
import { MembershipManagement } from "@/components/admin/MembershipManagement";
import { ScheduleManagement } from "@/components/admin/ScheduleManagement";
import { QrCodeManager } from "@/components/admin/QrCodeManager";
import { AttendanceManagement } from "@/components/admin/AttendanceManagement";
import { AuditLogManagement } from "@/components/admin/AuditLogManagement";
import { PaymentManagement } from "@/components/admin/PaymentManagement";
import { TutorManagement } from "@/components/admin/TutorManagement";
import { AnalyticsManagement } from "@/components/admin/AnalyticsManagement";

// Tutor Views
import { TutorDashboard } from "@/components/tutor/TutorDashboard";

// Member Views
import { MemberDashboard, MemberSubTab } from "@/components/member/MemberDashboard";

import {
  Users,
  Calendar,
  QrCode,
  History,
  Gift,
  Home,
  Settings,
  Menu,
} from "lucide-react";

function MainYogaApp() {
  const router = useRouter();
  const {
    currentRole,
    currentMember,
    isAuthenticated,
    isAuthLoading,
    logout,
    showToast,
  } = useYoga();
  const hasActiveMemberAccess =
    currentRole === "member" &&
    currentMember?.status === "active" &&
    !currentMember.archivedAt;
  const showAuthSkeleton = useDelayedSkeleton(isAuthLoading);

  // Guard: redirect ke login jika belum autentikasi
  // useEffect dipakai agar tidak SSR mismatch
  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isAuthLoading, router]);

  // Sub-tabs states
  const [adminTab, setAdminTab] = useState<AdminTab>("dashboard");
  const [isAdminSidebarOpen, setIsAdminSidebarOpen] = useState(false);
  const [tutorTab, setTutorTab] = useState<"jadwal" | "absensi" | "riwayat" | "pengaturan">("jadwal");
  const [tutorSearch, setTutorSearch] = useState("");
  const [memberTab, setMemberTab] = useState<MemberSubTab>("overview");
  const [isTutorLoggingOut, setIsTutorLoggingOut] = useState(false);

  const handleTutorLogout = async () => {
    setIsTutorLoggingOut(true);
    try {
      await logout();
      router.replace("/login");
    } catch (error) {
      console.error("Could not sign out:", error);
      showToast("Gagal keluar. Silakan coba kembali.", "error");
      setIsTutorLoggingOut(false);
    }
  };

  if (isAuthLoading || showAuthSkeleton) {
    return (
      <div
        className={`min-h-screen bg-prana-offwhite transition-opacity duration-100 motion-reduce:transition-none ${
          showAuthSkeleton ? "opacity-100" : "opacity-0"
        }`}
        role={showAuthSkeleton ? "status" : undefined}
        aria-label={showAuthSkeleton ? "Memuat aplikasi" : undefined}
        aria-hidden={!showAuthSkeleton}
      >
        <header className="flex min-h-16 items-center justify-between border-b border-prana-sand bg-white px-4 sm:px-6">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-10 w-10 rounded-full" />
        </header>
        <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
          <Skeleton className="h-8 w-48" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="space-y-4 rounded-2xl border border-prana-sand bg-white p-4">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-9 w-1/3" />
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
          </div>
          <div className="space-y-4 rounded-2xl border border-prana-sand bg-white p-4">
            <Skeleton className="h-5 w-40" />
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        </main>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div
      className={`min-h-screen w-full overflow-x-clip ${
        currentRole === "tutor" ? "bg-[#EFECE6] sm:bg-prana-offwhite/80" : "bg-prana-offwhite/80"
      } text-prana-espresso font-sans ${
        currentRole === "admin" ? "flex" : "flex flex-col"
      }`}
    >
      {currentRole === "admin" ? (
        <>
          <AdminSidebar
            activeTab={adminTab}
            isOpen={isAdminSidebarOpen}
            onNavigate={setAdminTab}
            onClose={() => setIsAdminSidebarOpen(false)}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <Navbar
              showBrand={false}
              leadingContent={
                <button
                  type="button"
                  onClick={() => setIsAdminSidebarOpen(true)}
                  aria-label="Buka menu admin"
                  aria-expanded={isAdminSidebarOpen}
                  aria-controls="admin-navigation"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-prana-sand bg-white text-prana-earth transition-colors hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth lg:hidden"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>
              }
            />
            <main className="mx-auto w-full max-w-[1360px] flex-1 page-gutter py-6">
              {adminTab === "dashboard" && <AdminDashboard onNavigateTab={setAdminTab} />}
              {adminTab === "members" && <MemberManagement />}
              {adminTab === "membership" && <MembershipManagement />}
              {adminTab === "schedule" && <ScheduleManagement />}
              {adminTab === "qr" && <QrCodeManager />}
              {adminTab === "attendance" && <AttendanceManagement />}
              {adminTab === "audit" && <AuditLogManagement />}
              {adminTab === "payments" && <PaymentManagement />}
              {adminTab === "tutors" && <TutorManagement />}
              {adminTab === "analytics" && <AnalyticsManagement />}
              {adminTab === "settings" && <AccountSettings />}
            </main>
            <footer className="mt-auto border-t border-prana-sand text-xs text-prana-brown">
              <div className="mx-auto flex max-w-[1360px] items-center justify-between page-gutter py-2">
                <span className="font-medium text-prana-earth">ZKY Yoga Studio</span>
                <span>Panel administrator</span>
              </div>
            </footer>
          </div>
        </>
      ) : (
        <>
          <Navbar
            searchValue={currentRole === "tutor" ? tutorSearch : undefined}
            onSearchChange={currentRole === "tutor" ? setTutorSearch : undefined}
            onProfileClick={currentRole === "tutor" ? () => setTutorTab("pengaturan") : undefined}
          />
          <main className="mx-auto min-w-0 w-full max-w-[1360px] flex-1 space-y-6 overflow-x-clip page-gutter pb-24 pt-4 sm:pt-6">
            {currentRole === "tutor" && (
              <TutorDashboard
                externalTab={tutorTab}
                onTabChange={setTutorTab}
                externalSearch={tutorSearch}
                onSearchChange={setTutorSearch}
                onLogout={() => void handleTutorLogout()}
                isLoggingOut={isTutorLoggingOut}
              />
            )}
            {currentRole === "member" && (
              <MemberDashboard externalTab={memberTab} onTabChange={setMemberTab} />
            )}
          </main>

          <nav
            className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E8E2D9] bg-[#FDFBF7]/95 shadow-[0_-4px_20px_-4px_rgba(44,38,33,0.06)] backdrop-blur-md sm:hidden safe-bottom"
          >
            {currentRole === "member" && (
              <div className="no-scrollbar flex h-16 items-center gap-2 overflow-x-auto px-2">
                {[
                  { tab: "overview" as const, label: "Beranda", Icon: Home },
                  ...(hasActiveMemberAccess
                    ? [
                        { tab: "schedule" as const, label: "Jadwal", Icon: Calendar },
                        { tab: "qr_scan" as const, label: "Scan QR", Icon: QrCode },
                      ]
                    : []),
                  { tab: "history" as const, label: "Riwayat", Icon: History },
                  { tab: "compensation" as const, label: "Komp.", Icon: Gift },
                  { tab: "profile" as const, label: "Profil", Icon: Settings },
                ].map(({ tab, label, Icon }) => {
                  const isActive = memberTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setMemberTab(tab)}
                      aria-label={tab === "compensation" ? "Kompensasi" : label}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex h-12 min-w-14 shrink-0 flex-col items-center justify-center gap-2 rounded-lg text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
                        isActive ? "bg-prana-cream text-prana-earth" : "text-prana-brown"
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentRole === "tutor" && (
              <div className="grid grid-cols-4 gap-2 p-4">
                {[
                  { tab: "jadwal" as const, label: "Jadwal", Icon: Calendar },
                  { tab: "absensi" as const, label: "Absensi", Icon: Users },
                  { tab: "riwayat" as const, label: "Riwayat", Icon: History },
                  { tab: "pengaturan" as const, label: "Profil", Icon: Settings },
                ].map(({ tab, label, Icon }) => {
                  const isActive = tutorTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setTutorTab(tab)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-12 flex-col items-center justify-center rounded-2xl py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] ${
                        isActive ? "bg-[#476B58] text-white" : "text-[#6E6559] hover:bg-[#F5F0E8]"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span className={`mt-2 text-[10px] ${isActive ? "font-bold" : "font-semibold"}`}>{label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </nav>

          <footer className="mt-auto hidden border-t border-prana-sand text-xs text-prana-brown sm:block">
            <div className="mx-auto flex max-w-[1360px] items-center justify-between page-gutter py-2">
              <span className="font-medium text-prana-earth">ZKY Yoga Studio</span>
              <span>Jadwal kelas Senin–Jumat</span>
            </div>
          </footer>
        </>
      )}

      {/* Global Toast Alerts */}
      <ToastContainer />
    </div>
  );
}

export default function Page() {
  return <MainYogaApp />;
}
