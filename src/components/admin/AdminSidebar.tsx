"use client";

import React from "react";
import {
  Award,
  BarChart3,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  LayoutDashboard,
  QrCode,
  ReceiptText,
  Settings,
  Users,
  UserRound,
  X,
} from "lucide-react";

export type AdminTab =
  | "dashboard"
  | "members"
  | "membership"
  | "schedule"
  | "qr"
  | "attendance"
  | "audit"
  | "payments"
  | "tutors"
  | "analytics"
  | "settings";

interface AdminNavItem {
  tab: AdminTab;
  label: string;
  Icon: typeof LayoutDashboard;
}

interface AdminNavGroup {
  label: string;
  items: AdminNavItem[];
}

interface AdminSidebarProps {
  activeTab: AdminTab;
  isOpen: boolean;
  onNavigate: (tab: AdminTab) => void;
  onClose: () => void;
}

const adminNavGroups: AdminNavGroup[] = [
  {
    label: "Operasional harian",
    items: [
      { tab: "dashboard", label: "Beranda", Icon: LayoutDashboard },
      { tab: "schedule", label: "Jadwal", Icon: Calendar },
      { tab: "qr", label: "QR", Icon: QrCode },
      { tab: "attendance", label: "Absensi", Icon: CalendarCheck2 },
    ],
  },
  {
    label: "Manajemen studio",
    items: [
      { tab: "members", label: "Member", Icon: Users },
      { tab: "membership", label: "Kuota", Icon: Award },
      { tab: "tutors", label: "Tutor", Icon: UserRound },
      { tab: "payments", label: "Bayar", Icon: ReceiptText },
    ],
  },
  {
    label: "Laporan & sistem",
    items: [
      { tab: "analytics", label: "Analitik", Icon: BarChart3 },
      { tab: "audit", label: "Log", Icon: ClipboardList },
      { tab: "settings", label: "Profil", Icon: Settings },
    ],
  },
];

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab,
  isOpen,
  onNavigate,
  onClose,
}) => (
  <>
    {isOpen && (
      <button
        type="button"
        aria-label="Tutup navigasi admin"
        onClick={onClose}
        className="fixed inset-0 z-50 bg-prana-espresso/40 lg:hidden"
      />
    )}

    <aside
      id="admin-navigation"
      className={`fixed bottom-0 left-0 top-0 z-[60] flex w-72 shrink-0 flex-col border-r border-prana-sand bg-prana-offwhite transition-transform duration-200 motion-reduce:transition-none lg:sticky lg:top-0 lg:bottom-auto lg:h-screen lg:translate-x-0 ${
        isOpen ? "visible translate-x-0" : "invisible -translate-x-full lg:visible"
      }`}
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-prana-sand px-5">
        <div className="flex items-center gap-3">
          <img
            src="/zky-yoga-logo.png"
            alt="Logo ZKY Yoga"
            className="h-10 w-10 rounded-full object-cover"
          />
          <div>
            <p className="text-sm font-semibold text-prana-espresso">ZKY Yoga</p>
            <p className="mt-0.5 text-xs text-prana-brown">Studio Management</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup menu"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-prana-brown transition-colors hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth lg:hidden"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Menu utama admin" className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {adminNavGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wide text-prana-brown">
              {group.label}
            </p>
            {group.items.map(({ tab, label, Icon }) => {
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    onNavigate(tab);
                    onClose();
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
                    isActive
                      ? "bg-prana-earth font-semibold text-white"
                      : "font-medium text-prana-brown hover:bg-prana-cream hover:text-prana-espresso"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-prana-sand p-4">
        <p className="rounded-xl border border-prana-sand bg-white px-3 py-3 text-xs leading-5 text-prana-brown">
          Panel pengelolaan operasional studio.
        </p>
      </div>
    </aside>
  </>
);
