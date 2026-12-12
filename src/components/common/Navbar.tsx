"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useYoga } from "@/context/YogaContext";
import { Bell, Calendar, LogOut, Loader2, Search, X } from "lucide-react";
import { fetchAppNotifications } from "@/lib/firebase-auth-client";
import type { AppNotification } from "@/types/yoga";

interface NavbarProps {
  leadingContent?: React.ReactNode;
  showBrand?: boolean;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  onProfileClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  leadingContent,
  showBrand = true,
  searchValue,
  onSearchChange,
  onProfileClick,
}) => {
  const router = useRouter();
  const { currentRole, currentTutor, currentMember, currentAdminName, isAuthenticated, logout, showToast } = useYoga();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isTutorSearchOpen, setIsTutorSearchOpen] = useState(false);
  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);
  const notificationsRequestPending = useRef(false);
  const lastNotificationsRefresh = useRef(0);

  const accountName =
    currentRole === "tutor"
      ? currentTutor?.name
      : currentRole === "member"
        ? currentMember?.name
        : currentAdminName;

  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      lastNotificationsRefresh.current = 0;
      return;
    }
    if (!isNotificationOpen) return;
    let active = true;

    const refresh = async () => {
      if (
        notificationsRequestPending.current ||
        document.visibilityState !== "visible" ||
        Date.now() - lastNotificationsRefresh.current < 5 * 60 * 1000
      ) {
        return;
      }
      notificationsRequestPending.current = true;
      setIsLoadingNotifications(true);
      try {
        const data = await fetchAppNotifications();
        if (!active) return;
        setNotifications(data);
        setNotificationsError(null);
        lastNotificationsRefresh.current = Date.now();
      } catch (error: unknown) {
        if (!active) return;
        console.error("Could not load notifications:", error);
        setNotificationsError(
          error instanceof Error ? error.message : "Notifikasi gagal dimuat dari server."
        );
      } finally {
        notificationsRequestPending.current = false;
        if (active) setIsLoadingNotifications(false);
      }
    };

    void refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [currentRole, isAuthenticated, isNotificationOpen]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      router.replace("/login");
    } catch (error) {
      console.error("Could not sign out:", error);
      showToast("Gagal keluar. Silakan coba kembali.", "error");
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E2D9] bg-[#FDFBF7]/95 text-[#2C2621] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          {leadingContent}
          {showBrand && (
            <>
              <img
                src="/zky-yoga-logo.png"
                alt="Logo ZKY Yoga"
                className="h-8 w-8 rounded-full object-cover sm:h-10 sm:w-10"
              />
              <span className="truncate text-[15px] font-semibold tracking-tight text-[#2C2621] sm:text-base">
                ZKY Yoga
              </span>
              {currentRole === "tutor" && (
                <span className="hidden items-center gap-1 rounded-full border border-[#C3D9CE] bg-[#E1ECE6] px-2 py-0.5 text-[10px] font-bold text-[#385546] min-[360px]:inline-flex sm:gap-1.5 sm:px-2.5 sm:text-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#476B58]" />
                  Tutor
                </span>
              )}
            </>
          )}
        </div>

        {currentRole === "tutor" && onSearchChange && (
          <div className="mx-2 hidden w-full max-w-md md:block">
            <label className="relative block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown"
                aria-hidden="true"
              />
              <span className="sr-only">Cari jadwal atau kelas</span>
              <input
                type="search"
                value={searchValue ?? ""}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Cari jadwal atau kelas..."
                className="h-10 w-full rounded-xl border border-prana-sand bg-white pl-9 pr-9 text-sm text-prana-espresso placeholder:text-prana-brown/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-prana-brown hover:bg-prana-cream"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </label>
          </div>
        )}

        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {currentRole === "tutor" && onSearchChange && (
            <button
              type="button"
              onClick={() => setIsTutorSearchOpen((open) => !open)}
              aria-label={isTutorSearchOpen ? "Tutup pencarian" : "Cari jadwal"}
              aria-expanded={isTutorSearchOpen}
              aria-controls="tutor-mobile-search"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8E2D9] bg-[#F5F0E8]/80 text-[#4A433B] transition-colors hover:bg-[#F5F0E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] md:hidden"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {currentRole === "tutor" && (
            <span className="hidden h-9 items-center gap-2 rounded-xl border border-[#E8CEB7]/80 bg-[#F3E5D8]/70 px-3.5 text-xs font-medium text-[#7A593E] lg:inline-flex">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {new Date().toLocaleDateString("id-ID", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </span>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsNotificationOpen((open) => !open)}
              aria-label={`Notifikasi, ${notifications.length} pemberitahuan`}
              aria-expanded={isNotificationOpen}
              aria-controls="notification-panel"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E2D9] bg-white text-[#5A5248] transition-colors hover:bg-[#F5F0E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58]"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {notifications.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-prana-earth px-1 text-[10px] font-bold text-white">
                  {notifications.length > 9 ? "9+" : notifications.length}
                </span>
              )}
            </button>
            {isNotificationOpen && (
              <section
                id="notification-panel"
                role="dialog"
                aria-label="Notifikasi"
                className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(90vw,24rem)] overflow-hidden rounded-2xl border border-prana-sand bg-prana-offwhite text-prana-espresso shadow-xl"
              >
                <div className="flex items-center justify-between border-b border-prana-sand px-4 py-3">
                  <h2 className="font-serif text-base font-bold">Notifikasi</h2>
                  <button
                    type="button"
                    onClick={() => setIsNotificationOpen(false)}
                    aria-label="Tutup notifikasi"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-prana-brown hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="max-h-[min(65vh,28rem)] overflow-y-auto">
                  {notificationsError ? (
                    <p role="alert" className="px-4 py-4 text-sm text-rose-800">
                      {notificationsError}
                    </p>
                  ) : isLoadingNotifications && notifications.length === 0 ? (
                    <p role="status" className="px-4 py-4 text-sm text-prana-brown">
                      Memuat notifikasi…
                    </p>
                  ) : notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-sm text-prana-brown">
                      Belum ada pemberitahuan.
                    </p>
                  ) : (
                    <ul className="divide-y divide-prana-sand">
                      {notifications.map((notification) => (
                        <li key={notification.id} className="px-4 py-3">
                          <p className="text-sm font-semibold text-prana-espresso">
                            {notification.title}
                          </p>
                          <p className="mt-1 text-sm leading-5 text-prana-brown">
                            {notification.message}
                          </p>
                          <time
                            dateTime={notification.createdAt}
                            className="mt-1 block text-xs text-prana-brown/80"
                          >
                            {new Date(notification.createdAt).toLocaleString("id-ID")}
                          </time>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            )}
          </div>
          {currentRole === "tutor" && onProfileClick ? (
            <button
              type="button"
              onClick={onProfileClick}
              aria-label="Buka profil tutor"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#F3E5D8] bg-[#634832] text-[11px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] sm:w-auto sm:gap-2 sm:rounded-xl sm:border sm:border-transparent sm:px-2.5 sm:py-1 sm:text-left sm:text-[#2C2621] sm:hover:border-[#E8E2D9] sm:hover:bg-[#F5F0E8]"
            >
              <span className="sm:hidden">
                {(accountName ?? currentRole).split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
              </span>
              <span className="hidden h-7 w-7 items-center justify-center rounded-full bg-[#634832] text-[11px] font-bold text-white sm:flex">
                {(accountName ?? currentRole).split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
              </span>
              <span className="hidden max-w-28 truncate text-xs font-semibold sm:block">
                {accountName ?? currentRole}
              </span>
            </button>
          ) : (
          <div className="flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-1 text-left sm:h-9 sm:border sm:border-transparent sm:hover:border-[#E8E2D9] sm:hover:bg-[#F5F0E8]">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#634832] text-[11px] font-bold text-white">
              {(accountName ?? currentRole).split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
            </span>
            <p className="hidden max-w-28 truncate text-xs font-semibold text-[#2C2621] sm:block">
              {accountName ?? currentRole}
            </p>
          </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className={`${currentRole === "tutor" ? "hidden sm:flex" : "flex"} h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#E8E2D9] bg-white px-3 text-xs font-semibold text-[#4A433B] transition-colors hover:bg-[#F3E5D8]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] disabled:cursor-wait disabled:opacity-60`}
            aria-label="Keluar dari akun"
          >
            {isLoggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
      {currentRole === "tutor" && onSearchChange && isTutorSearchOpen && (
        <div id="tutor-mobile-search" className="border-t border-[#E8E2D9]/70 bg-[#FDFBF7] px-4 py-2 md:hidden">
          <label className="relative block">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown"
              aria-hidden="true"
            />
            <span className="sr-only">Cari jadwal atau kelas</span>
            <input
              type="search"
              value={searchValue ?? ""}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Cari jadwal atau kelas..."
              className="h-10 w-full rounded-xl border border-prana-sand bg-white pl-9 pr-9 text-sm text-prana-espresso placeholder:text-prana-brown/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Hapus pencarian"
                className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-prana-brown hover:bg-prana-cream"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </label>
        </div>
      )}
    </header>
  );
};
