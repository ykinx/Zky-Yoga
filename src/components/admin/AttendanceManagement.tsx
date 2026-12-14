"use client";

import React, { useEffect, useState } from "react";
import { useYoga } from "@/context/YogaContext";
import { fetchAdminAttendance } from "@/lib/firebase-auth-client";
import { getStudioDate } from "@/lib/studio-date";
import type { AttendanceRecord } from "@/types/yoga";
import { Skeleton, useDelayedSkeleton } from "@/components/common/Skeleton";
import {
  CalendarCheck2,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  UserCheck,
  Plus,
  ShieldCheck,
  Users,
  X,
  Download,
} from "lucide-react";

function getDateDaysAgo(days: number): string {
  const date = new Date(`${getStudioDate()}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function csvCell(value: string): string {
  const safeValue = /^[\u0000-\u0020]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

export const AttendanceManagement: React.FC = () => {
  const {
    dailySessions,
    members,
    manualCheckIn,
  } = useYoga();

  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [startDate, setStartDate] = useState(() => getDateDaysAgo(30));
  const [endDate, setEndDate] = useState(() => getStudioDate());
  const [isLoadingReport, setIsLoadingReport] = useState(true);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportTruncated, setReportTruncated] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSessionFilter, setSelectedSessionFilter] = useState<string>("all");
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (startDate > endDate) {
      setReportError("Tanggal mulai tidak boleh melewati tanggal akhir.");
      setAttendanceRecords([]);
      setReportTruncated(false);
      setIsLoadingReport(false);
      return () => {
        active = false;
      };
    }

    setIsLoadingReport(true);
    setReportError(null);
    void fetchAdminAttendance(startDate, endDate)
      .then(({ records, truncated }) => {
        if (!active) return;
        setAttendanceRecords(records);
        setReportTruncated(truncated);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load attendance report:", error);
        setReportError(
          error instanceof Error ? error.message : "Laporan kehadiran gagal dimuat dari server."
        );
      })
      .finally(() => {
        if (active) setIsLoadingReport(false);
      });

    return () => {
      active = false;
    };
  }, [startDate, endDate]);

  // Manual Check-in Form
  const [manualSessionId, setManualSessionId] = useState(dailySessions[1]?.id || dailySessions[0]?.id || "");
  const [manualMemberId, setManualMemberId] = useState(members[0]?.id || "");

  const filteredAttendance = attendanceRecords.filter((record) => {
    const matchesSearch =
      record.memberName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.className.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.memberEmail.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSession =
      selectedSessionFilter === "all" ? true : record.sessionId === selectedSessionFilter;
    return matchesSearch && matchesSession;
  });
  const isLoadingEmptyReport = isLoadingReport && filteredAttendance.length === 0;
  const showAttendanceSkeleton = useDelayedSkeleton(isLoadingEmptyReport);
  const renderAttendanceSkeleton = isLoadingEmptyReport || showAttendanceSkeleton;
  const regularAttendanceCount = filteredAttendance.filter(
    (record) => record.quotaTypeUsed === "reguler"
  ).length;
  const compensationAttendanceCount = filteredAttendance.length - regularAttendanceCount;

  const handleExportCsv = () => {
    const header = [
      "Tanggal sesi",
      "Kelas",
      "Sesi",
      "Nama member",
      "Email member",
      "Tutor",
      "Kuota",
      "Waktu check-in",
      "Metode verifikasi",
    ];
    const rows = filteredAttendance.map((record) => [
      record.sessionDate,
      record.className,
      record.sessionType,
      record.memberName,
      record.memberEmail,
      record.tutorName,
      record.quotaTypeUsed,
      record.checkInTime,
      record.verifiedBy,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((value) => csvCell(String(value ?? ""))).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-kehadiran-${startDate}-${endDate}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const handleManualCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualSessionId || !manualMemberId) return;

    const result = await manualCheckIn(manualSessionId, manualMemberId);
    if (!result.success) return;
    setIsManualModalOpen(false);
    try {
      const report = await fetchAdminAttendance(startDate, endDate);
      setAttendanceRecords(report.records);
      setReportTruncated(report.truncated);
    } catch (error: unknown) {
      setReportError(
        error instanceof Error ? error.message : "Laporan kehadiran gagal diperbarui."
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
    <header className="flex flex-col gap-2 border-b border-prana-sand pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
        <h2 className="text-xl font-semibold text-prana-espresso">Rekap absensi</h2>
        <p className="mt-2 text-sm text-prana-brown">
          Tinjau kehadiran dan catat absensi manual bila diperlukan.
          </p>
        </div>

        <button
          onClick={() => setIsManualModalOpen(true)}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-prana-earth px-4 text-sm font-semibold text-white transition-colors hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth focus-visible:ring-offset-2"
        >
        <UserCheck className="h-4 w-4" aria-hidden="true" />
        <span>Catat absensi</span>
        </button>
    </header>

      {reportError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {reportError}
        </div>
      )}
      {reportTruncated && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Hasil dibatasi hingga 5.000 catatan. Persempit rentang tanggal untuk melihat laporan lengkap.
        </p>
      )}

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Ringkasan laporan">
        <div className="rounded-xl border border-prana-sand bg-white p-4">
          <p className="text-sm text-prana-brown">Total kehadiran</p>
          <p className="mt-2 text-xl font-bold tabular-nums text-prana-espresso">{filteredAttendance.length}</p>
        </div>
        <div className="rounded-xl border border-prana-sand bg-white p-4">
          <p className="text-sm text-prana-brown">Kuota reguler</p>
          <p className="mt-2 text-xl font-bold tabular-nums text-prana-espresso">{regularAttendanceCount}</p>
        </div>
        <div className="rounded-xl border border-prana-sand bg-white p-4">
          <p className="text-sm text-prana-brown">Kompensasi terpakai</p>
          <p className="mt-2 text-xl font-bold tabular-nums text-prana-espresso">{compensationAttendanceCount}</p>
        </div>
        <div className="rounded-xl border border-prana-sand bg-white p-4">
          <p className="text-sm text-prana-brown">Sesi pada laporan</p>
          <p className="mt-2 text-xl font-bold tabular-nums text-prana-espresso">
            {new Set(filteredAttendance.map((record) => record.sessionId)).size}
          </p>
        </div>
      </section>

      {/* Real-time Session Capacity Monitoring Cards */}
      <section className="rounded-xl border border-prana-sand bg-white p-4 sm:p-6">
        <h3 className="mb-2 text-base font-semibold text-prana-espresso">
          Peserta per sesi
        </h3>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {dailySessions.slice(0, 4).map((session) => {
            const count = attendanceRecords.filter((a) => a.sessionId === session.id).length;
            const pct = Math.min(100, Math.round((count / session.maxCapacity) * 100));

            return (
              <button
                type="button"
                key={session.id}
                onClick={() => setSelectedSessionFilter(session.id)}
                aria-pressed={selectedSessionFilter === session.id}
                className={`w-full rounded-lg border p-4 text-left transition-colors ${
                  selectedSessionFilter === session.id
                    ? "border-prana-earth bg-prana-cream"
                    : "border-prana-sand bg-white hover:bg-prana-cream"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-prana-espresso">{session.className}</span>
                  <span className="shrink-0 text-sm capitalize text-prana-brown">{session.sessionType}</span>
                </div>
                <div className="mt-2 text-sm text-prana-brown">
                  {session.dayOfWeek}, {session.date}
                </div>
                <div className="mt-2 text-sm font-medium text-prana-earth">
                  {count} / {session.maxCapacity} peserta ({pct}%)
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter and Search Bar */}
      <div className="bg-prana-offwhite p-4 rounded-2xl border border-prana-peach shadow-sm flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-prana-brown/70" />
          <input
            type="text"
            placeholder="Cari nama member atau kelas..."
            aria-label="Cari nama member, email, atau kelas"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs pl-9 pr-4 py-2 rounded-xl bg-prana-cream border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <label htmlFor="attendance-session-filter" className="text-xs font-semibold text-prana-brown whitespace-nowrap">
            Filter Sesi:
          </label>
          <select
            id="attendance-session-filter"
            value={selectedSessionFilter}
            onChange={(e) => setSelectedSessionFilter(e.target.value)}
            className="text-xs p-4 rounded-xl bg-prana-cream border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown w-full sm:w-auto"
          >
            <option value="all">Semua Sesi Kelas ({attendanceRecords.length} Kehadiran)</option>
            {dailySessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.dayOfWeek} {s.sessionType.toUpperCase()} - {s.className}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-2 rounded-2xl border border-prana-peach bg-prana-offwhite p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="attendance-start-date" className="mb-2 block text-sm font-semibold text-prana-earth">
            Dari tanggal
          </label>
          <input
            id="attendance-start-date"
            type="date"
            value={startDate}
            max={endDate}
            onChange={(event) => setStartDate(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-prana-sand bg-prana-offwhite px-4 text-sm text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <div>
          <label htmlFor="attendance-end-date" className="mb-2 block text-sm font-semibold text-prana-earth">
            Sampai tanggal
          </label>
          <input
            id="attendance-end-date"
            type="date"
            value={endDate}
            min={startDate}
            onChange={(event) => setEndDate(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-prana-sand bg-prana-offwhite px-4 text-sm text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={isLoadingReport || filteredAttendance.length === 0}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-prana-earth px-4 text-sm font-semibold text-white hover:bg-prana-espresso disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Ekspor CSV
        </button>
      </div>

      {/* Mobile Attendance Log Cards (sm:hidden) */}
      <div className="sm:hidden space-y-2">
        {renderAttendanceSkeleton ? (
          <div
            role={showAttendanceSkeleton ? "status" : undefined}
            aria-label={showAttendanceSkeleton ? "Memuat laporan kehadiran" : undefined}
            aria-hidden={!showAttendanceSkeleton}
            className={`space-y-2 transition-opacity duration-100 motion-reduce:transition-none ${
              showAttendanceSkeleton ? "opacity-100" : "opacity-0"
            }`}
          >
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="space-y-2 rounded-2xl border border-prana-peach bg-prana-offwhite p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-32" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  <Skeleton className="h-7 w-20" />
                </div>
                <div className="flex justify-between border-t border-prana-peach pt-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredAttendance.length === 0 ? (
          <div className="bg-prana-offwhite p-6 rounded-2xl border border-prana-sand text-center text-prana-brown/70 text-xs">
            Belum ada data kehadiran pada filter ini.
          </div>
        ) : (
          filteredAttendance.map((record) => (
            <div
              key={record.id}
              className="bg-prana-offwhite p-4 rounded-2xl border border-prana-peach shadow-xs space-y-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-bold text-prana-espresso text-sm">{record.memberName}</h4>
                  <div className="text-[11px] text-prana-brown font-medium">{record.className}</div>
                </div>
                <span
                  className={`inline-block font-mono font-bold text-[10px] p-2 rounded-md ${
                    record.quotaTypeUsed === "reguler"
                      ? "bg-prana-sand/60 text-prana-teal"
                      : "bg-amber-100 text-prana-earth"
                  }`}
                >
                  -{record.quotaTypeUsed}
                </span>
              </div>

              <div className="pt-2 border-t border-prana-peach flex items-center justify-between text-[10px] text-prana-brown/70 font-mono">
                <span>{record.sessionDate} • {new Date(record.checkInTime).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span>
                <span className="text-prana-brown font-sans">Tutor: {record.tutorName}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Attendance Log Table (hidden sm:block) */}
      <div className="hidden sm:block bg-prana-offwhite rounded-3xl border border-prana-peach shadow-sm overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="attendance-table-caption"
          className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
        >
          <table className="w-full text-left text-xs text-prana-brown">
            <caption id="attendance-table-caption" className="sr-only">
              Log kehadiran member per sesi kelas
            </caption>
            <thead className="bg-prana-cream/80 text-prana-earth font-semibold uppercase tracking-wider border-b border-prana-peach">
              <tr>
                <th scope="col" className="p-4">Nama Member</th>
                <th scope="col" className="p-4">Kelas & Sesi</th>
                <th scope="col" className="p-4">Instruktur</th>
                <th scope="col" className="p-4">Tanggal & Waktu Absen</th>
                <th scope="col" className="p-4 text-center">Kuota Terpotong</th>
                <th scope="col" className="p-4 text-right">Metode Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-prana-sand/60">
              {renderAttendanceSkeleton ? (
                Array.from({ length: 4 }, (_, index) => (
                  <tr
                    key={index}
                    role={index === 0 && showAttendanceSkeleton ? "status" : undefined}
                    aria-label={index === 0 && showAttendanceSkeleton ? "Memuat laporan kehadiran" : undefined}
                    aria-hidden={!showAttendanceSkeleton || index > 0}
                    className={`transition-opacity duration-100 motion-reduce:transition-none ${
                      showAttendanceSkeleton ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    {Array.from({ length: 6 }, (_, cell) => (
                      <td key={cell} className="p-4">
                        <Skeleton className={`h-4 ${cell === 0 ? "w-32" : "w-24"}`} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredAttendance.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-prana-brown/70">
                    Belum ada data kehadiran pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredAttendance.map((record) => (
                  <tr key={record.id} className="hover:bg-prana-cream/60 transition-colors">
                    {/* Member */}
                    <td className="p-4">
                      <div className="font-semibold text-prana-espresso text-sm">{record.memberName}</div>
                      <div className="text-[11px] text-prana-brown/70 font-mono">{record.memberEmail}</div>
                    </td>

                    {/* Class & Session */}
                    <td className="p-4">
                      <div className="font-medium text-prana-espresso">{record.className}</div>
                      <div className="flex items-center gap-2 mt-2">
                        <span
                          className={`text-[9px] font-bold uppercase p-2 rounded ${
                            record.sessionType === "pagi"
                              ? "bg-amber-100 text-prana-earth"
                              : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          Sesi {record.sessionType}
                        </span>
                      </div>
                    </td>

                    {/* Tutor */}
                    <td className="p-4 font-medium text-prana-earth">{record.tutorName}</td>

                    {/* Date & Time */}
                    <td className="p-4">
                      <div className="font-mono text-prana-espresso">{record.sessionDate}</div>
                      <div className="text-[10px] text-prana-brown/70 font-mono">
                        Pukul {new Date(record.checkInTime).toLocaleTimeString("id-ID")}
                      </div>
                    </td>

                    {/* Quota Deducted */}
                    <td className="p-4 text-center">
                      <span
                        className={`inline-block font-mono font-bold text-xs p-2 rounded-lg ${
                          record.quotaTypeUsed === "reguler"
                            ? "bg-prana-sand/60 text-prana-teal border border-prana-sand"
                            : "bg-amber-100 text-prana-earth border border-amber-200"
                        }`}
                      >
                        -1 {record.quotaTypeUsed.toUpperCase()}
                      </span>
                    </td>

                    {/* Verification Method */}
                    <td className="p-4 text-right">
                      <span className="inline-flex items-center gap-2 text-[11px] font-medium text-prana-brown bg-prana-offwhite p-2 rounded-full">
                        <ShieldCheck className="w-3.5 h-3.5 text-prana-earth" />
                        {record.verifiedBy === "qr_scanner"
                          ? "Scan QR Kamera"
                          : record.verifiedBy === "manual_admin"
                          ? "Manual Admin"
                          : "Manual Tutor"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: Manual Check-in by Admin */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-prana-espresso/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-prana-offwhite w-full max-w-md rounded-3xl shadow-2xl border border-prana-sand overflow-hidden flex flex-col">
            <div className="bg-prana-espresso text-white p-6 relative">
              <button
                onClick={() => setIsManualModalOpen(false)}
                className="absolute top-5 right-5 p-2 rounded-full bg-prana-offwhite/10 hover:bg-prana-offwhite/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-prana-gold text-xs font-semibold uppercase tracking-wider mb-2">
                <UserCheck className="w-4 h-4" />
                <span>Bantuan Check-in Manual</span>
              </div>
              <h3 className="text-xl font-bold font-serif">Absensi Manual Member</h3>
              <p className="text-xs text-prana-sand mt-2">
                Digunakan jika smartphone member lowbat atau mengalami kendala pemindaian QR studio.
              </p>
            </div>

            <form onSubmit={handleManualCheckInSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                  Pilih Sesi Kelas
                </label>
                <select
                  value={manualSessionId}
                  onChange={(e) => setManualSessionId(e.target.value)}
                  className="w-full p-2 rounded-xl border border-prana-sand font-medium"
                >
                  {dailySessions
                    .filter((s) => s.status !== "cancelled")
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.dayOfWeek} ({s.sessionType.toUpperCase()}) - {s.className} ({s.timeRange})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                  Pilih Member
                </label>
                <select
                  value={manualMemberId}
                  onChange={(e) => setManualMemberId(e.target.value)}
                  className="w-full p-2 rounded-xl border border-prana-sand font-medium"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Reguler: {m.regularQuota}, Komp: +{m.compensationQuota}) - Status: {m.status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-prana-cream p-4 rounded-xl border border-prana-sand text-prana-brown space-y-2">
                <span className="font-semibold block text-prana-espresso">Ketentuan Otomatis:</span>
                <p>• Kuota reguler (10/bulan) akan otomatis terpotong 1.</p>
                <p>• Jika reguler habis, kuota kompensasi akan otomatis terpotong 1.</p>
                <p>• Mencegah absensi ganda jika member sudah pernah absen di sesi ini.</p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="p-4 font-semibold text-prana-brown hover:bg-prana-offwhite rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="p-4 font-bold text-white bg-prana-earth hover:bg-prana-earth rounded-xl shadow-md"
                >
                  Konfirmasi Kehadiran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
