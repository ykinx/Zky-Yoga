"use client";

import React, { useState } from "react";
import { useYoga } from "@/context/YogaContext";
import {
  Users,
  AlertTriangle,
  QrCode,
  CheckCircle2,
  CalendarDays,
  Gift,
  ArrowRight,
  Ban,
} from "lucide-react";
import { DailyClassSession } from "@/types/yoga";
import { StudioQrModal } from "@/components/common/StudioQrModal";
import { ClassCancellationModal } from "@/components/admin/ClassCancellationModal";

interface AdminDashboardProps {
  onNavigateTab: (tab: "qr" | "members" | "attendance") => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigateTab }) => {
  const {
    members,
    dailySessions,
    attendanceRecords,
    compensationRecords,
    toggleSessionQr,
  } = useYoga();

  const [fullscreenSession, setFullscreenSession] = useState<DailyClassSession | null>(null);
  const [cancelModalSession, setCancelModalSession] = useState<DailyClassSession | null>(null);

  // 1. Ringkasan jumlah member
  const totalMembers = members.length;
  const activeMembers = members.filter((m) => m.status === "active").length;
  const expiredMembers = members.filter((m) => m.status === "expired").length;

  // 2. Informasi membership aktif (kuota reguler)
  const totalRegularRemaining = members
    .filter((m) => m.status === "active")
    .reduce((sum, m) => sum + m.regularQuota, 0);

  // 3. Ringkasan kehadiran kelas
  const totalAttendances = attendanceRecords.length;
  const regularUsedCount = attendanceRecords.filter((a) => a.quotaTypeUsed === "reguler").length;
  const compUsedCount = attendanceRecords.filter((a) => a.quotaTypeUsed === "kompensasi").length;

  // 4. Informasi kelas berlangsung dan dibatalkan
  const ongoingSessions = dailySessions.filter((s) => s.status === "active");
  const cancelledSessions = dailySessions.filter((s) => s.status === "cancelled");
  const completedSessions = dailySessions.filter((s) => s.status === "completed");
  const scheduledSessions = dailySessions.filter((s) => s.status === "scheduled");
  const totalSessions = dailySessions.length;

  // 5. Ringkasan kompensasi member
  const activeCompQuotas = members.reduce((sum, m) => sum + m.compensationQuota, 0);
  const totalCompRecordsGranted = compensationRecords.length;

  // Sessions today
  const today = new Date();
  const todayDateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate()
  ).padStart(2, "0")}`;
  const todaySessions = dailySessions.filter((s) => s.date === todayDateStr);
  const todayCancelledSessions = todaySessions.filter((s) => s.status === "cancelled");
  const recentAttendances = [...attendanceRecords]
    .sort((a, b) => Date.parse(b.checkInTime) - Date.parse(a.checkInTime))
    .slice(0, 5);

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex flex-col gap-3 border-b border-prana-sand pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-prana-cream px-2.5 py-1 text-xs font-medium text-prana-earth">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            {today.toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </span>
          <h1 className="text-xl font-semibold text-prana-espresso sm:text-2xl">Dashboard Admin</h1>
          <p className="mt-1 text-sm text-prana-brown">
            Ringkasan operasional studio, status kelas hari ini, dan aktivitas kehadiran.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onNavigateTab("qr")}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-prana-earth px-3 text-sm font-semibold text-white transition-colors hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth focus-visible:ring-offset-2"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            Kelola QR
          </button>
          <button
            onClick={() => onNavigateTab("members")}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-prana-sand bg-white px-3 text-sm font-semibold text-prana-earth transition-colors hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Member
          </button>
        </div>
      </header>

      <section
        aria-label="Ringkasan studio"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5"
      >
        <article className="flex min-h-32 flex-col justify-between rounded-2xl border border-prana-sand bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-prana-brown">Total member</h2>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-prana-cream text-prana-earth">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-prana-espresso">{totalMembers}</p>
            <p className="mt-1 text-xs text-prana-brown">
              {activeMembers} aktif · {expiredMembers} kedaluwarsa
            </p>
          </div>
        </article>
        <article className="flex min-h-32 flex-col justify-between rounded-2xl border border-prana-sand bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-prana-brown">Membership aktif</h2>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-prana-cream text-prana-teal">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-prana-espresso">{activeMembers}</p>
            <p className="mt-1 text-xs text-prana-brown">Sisa {totalRegularRemaining} kuota reguler</p>
          </div>
        </article>
        <article className="flex min-h-32 flex-col justify-between rounded-2xl border border-prana-sand bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-prana-brown">Kehadiran</h2>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-prana-cream text-prana-earth">
              <QrCode className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-prana-espresso">{totalAttendances}</p>
            <p className="mt-1 text-xs text-prana-brown">
              Reguler {regularUsedCount} · Kompensasi {compUsedCount}
            </p>
          </div>
        </article>
        <article className="flex min-h-32 flex-col justify-between rounded-2xl border border-prana-sand bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-prana-brown">Sesi kelas</h2>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-prana-cream text-prana-earth">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-prana-espresso">{totalSessions}</p>
            <div className="mt-1 text-xs text-prana-brown">
              <p>{scheduledSessions.length} terjadwal · {ongoingSessions.length} aktif</p>
              <p>{completedSessions.length} selesai · {cancelledSessions.length} batal</p>
            </div>
          </div>
        </article>
        <article className="flex min-h-32 flex-col justify-between rounded-2xl border border-prana-sand bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-prana-brown">Kuota kompensasi</h2>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-prana-cream text-prana-earth">
              <Gift className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="text-2xl font-semibold tabular-nums text-prana-espresso">{activeCompQuotas}</p>
            <p className="mt-1 text-xs text-prana-brown">{totalCompRecordsGranted} pemberian tercatat</p>
          </div>
        </article>
      </section>

      {/* Section: Sesi Kelas Hari Ini & Kontrol Cepat Absensi QR */}
      <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Left 2 Cols: Sesi Kelas Hari Ini */}
        <section className="rounded-3xl border border-prana-sand bg-white p-4 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-prana-espresso sm:text-lg">Sesi hari ini</h2>
              <p className="mt-1 text-sm text-prana-brown">Status kelas dan absensi QR.</p>
            </div>
            <button
              onClick={() => onNavigateTab("qr")}
              className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-medium text-prana-earth hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            >
              Semua QR <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {todayCancelledSessions.length > 0 && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                {todayCancelledSessions.length} sesi hari ini dibatalkan. QR absensi untuk sesi tersebut tidak aktif.
              </p>
            </div>
          )}

          {todaySessions.length === 0 ? (
            <p className="border-t border-prana-sand py-5 text-sm text-prana-brown">
              Belum ada sesi kelas hari ini.
            </p>
          ) : (
            <div className="divide-y divide-prana-sand">
              {todaySessions.map((session) => {
              const sessionAttendees = attendanceRecords.filter((a) => a.sessionId === session.id);
              const statusLabel =
                session.status === "active"
                  ? session.qrCodeActive ? "QR aktif" : "Berlangsung"
                  : session.status === "scheduled"
                  ? "Terjadwal"
                  : session.status === "completed"
                  ? "Selesai"
                  : "Dibatalkan";

              return (
                <div
                  key={session.id}
                  className={`flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between ${
                    session.status === "active"
                      ? "bg-prana-cream/40"
                      : session.status === "cancelled"
                      ? "opacity-75"
                      : ""
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                      <span className="shrink-0 rounded-md bg-prana-cream px-2 py-1 text-xs font-semibold capitalize text-prana-earth">
                        {session.sessionType}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-prana-espresso">{session.className}</h3>
                          <span
                            className={`rounded-md px-2 py-1 text-xs font-medium ${
                              session.status === "active"
                                ? "bg-prana-sand text-prana-espresso"
                                : session.status === "completed"
                                ? "bg-prana-cream text-prana-earth"
                                : session.status === "cancelled"
                                  ? "bg-rose-50 text-rose-900"
                                  : "bg-prana-offwhite text-prana-brown"
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-prana-brown">
                          <span>{session.timeRange}</span>
                          <span>{session.tutorName}</span>
                          <span>{session.room}</span>
                          <span>{sessionAttendees.length} / {session.maxCapacity} peserta</span>
                        </div>
                      </div>
                  </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 pl-11 sm:shrink-0 sm:pl-0">
                      {(session.status === "scheduled" || session.status === "active") && (
                        <>
                          <button
                            onClick={() => toggleSessionQr(session.id)}
                            className={`min-h-10 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth ${
                              session.qrCodeActive
                                ? "border border-prana-sand text-prana-earth hover:bg-prana-cream"
                                : "bg-prana-earth text-white hover:bg-prana-espresso"
                            }`}
                          >
                            {session.qrCodeActive ? "Tutup Absensi" : "Buka Absensi QR"}
                          </button>

                          <button
                            onClick={() => setFullscreenSession(session)}
                            className="flex h-10 w-10 items-center justify-center rounded-lg border border-prana-sand text-prana-earth transition-colors hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                            title="Buka Layar Kios Studio"
                            aria-label="Tampilkan QR layar penuh"
                          >
                            <QrCode className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => setCancelModalSession(session)}
                            className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-200 text-rose-900 transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-800"
                            title="Batalkan Kelas"
                            aria-label="Batalkan kelas"
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        </>
                      )}

                      {session.status === "cancelled" && (
                        <p className="text-sm text-prana-brown">Sesi dibatalkan. QR tidak aktif.</p>
                      )}

                      {session.status === "completed" && (
                        <p className="text-sm text-prana-brown">Sesi telah selesai.</p>
                      )}
                    </div>
                </div>
                );
              })}
            </div>
          )}

        </section>

        {/* Right 1 Col: Live Attendance Stream & Quick Stats */}
        <section className="flex flex-col justify-between rounded-3xl border border-prana-sand bg-white p-4 sm:p-6 lg:col-span-5 lg:min-h-[380px]">
          <div>
            <div className="mb-4 flex items-center justify-between border-b border-prana-sand pb-3">
              <h2 className="text-base font-semibold text-prana-espresso">
                Aktivitas kehadiran terbaru
              </h2>
            </div>

            <div className="space-y-3">
              {recentAttendances.length === 0 ? (
                <p className="py-5 text-sm text-prana-brown">
                  Belum ada aktivitas kehadiran.
                </p>
              ) : recentAttendances.map((record) => (
                <div
                  key={record.id}
                  className="flex items-center justify-between gap-2 border-t border-prana-sand py-3 text-sm first:border-0"
                >
                  <div>
                    <div className="font-semibold text-prana-espresso">{record.memberName}</div>
                    <div className="max-w-[170px] truncate text-sm text-prana-brown">
                      {record.className} ({record.sessionType})
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`rounded-md px-2 py-1 text-xs font-semibold ${
                        record.quotaTypeUsed === "reguler"
                          ? "bg-prana-sand/60 text-prana-teal"
                          : "bg-amber-100 text-prana-earth"
                      }`}
                    >
                      -{record.quotaTypeUsed}
                    </span>
                    <div className="mt-1 text-xs text-prana-brown">
                      {new Date(record.checkInTime).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 border-t border-prana-sand pt-4">
            <button
              onClick={() => onNavigateTab("attendance")}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-prana-earth transition-colors hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            >
              <span>Lihat rekap kehadiran</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>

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
