"use client";

import React, { useState } from "react";
import type { AttendanceRecord } from "@/types/yoga";
import { History, CheckCircle2 } from "lucide-react";
import { Skeleton, useDelayedSkeleton } from "@/components/common/Skeleton";

interface MemberAttendanceHistoryProps {
  records: AttendanceRecord[];
  totalAttended: number;
  isLoading: boolean;
  error: string | null;
}

export const MemberAttendanceHistory: React.FC<MemberAttendanceHistoryProps> = ({
  records,
  totalAttended,
  isLoading,
  error,
}) => {
  const myAttendances = records;
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sessionFilter, setSessionFilter] = useState<"all" | "pagi" | "sore">("all");
  const invalidDateRange = Boolean(startDate && endDate && startDate > endDate);
  const filteredAttendances = myAttendances.filter((record) => {
    if (invalidDateRange) return false;
    return (
      (!startDate || record.sessionDate >= startDate) &&
      (!endDate || record.sessionDate <= endDate) &&
      (sessionFilter === "all" || record.sessionType === sessionFilter)
    );
  });
  const recordedTotal = Number.isFinite(totalAttended)
    ? Math.max(0, totalAttended)
    : myAttendances.length;
  const totalAttendanceCount = Math.max(recordedTotal, myAttendances.length);
  const unavailableHistoryCount = Math.max(0, totalAttendanceCount - myAttendances.length);
  const regularUsed = myAttendances.filter((a) => a.quotaTypeUsed === "reguler").length;
  const compUsed = myAttendances.filter((a) => a.quotaTypeUsed === "kompensasi").length;
  const isLoadingEmptyHistory =
    isLoading && myAttendances.length === 0 && unavailableHistoryCount === 0;
  const showAttendanceSkeleton = useDelayedSkeleton(isLoadingEmptyHistory);
  const renderAttendanceSkeleton = isLoadingEmptyHistory || showAttendanceSkeleton;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-prana-sand pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-prana-espresso">Riwayat kehadiran</h2>
          <p className="mt-2 text-sm text-prana-brown">
            Daftar kelas yang pernah Anda ikuti.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 sm:w-auto">
          <div>
            <span className="block text-xs font-medium text-prana-brown">Total hadir</span>
            <span className="mt-2 block text-base font-semibold tabular-nums text-prana-espresso">
              {totalAttendanceCount}x
            </span>
          </div>
          <div>
            <span className="block text-xs font-medium text-prana-brown">Reguler</span>
            {renderAttendanceSkeleton ? (
              <Skeleton className="mt-2 h-5 w-8" />
            ) : (
              <span className="mt-2 block text-base font-semibold tabular-nums text-prana-espresso">{regularUsed}</span>
            )}
          </div>
          <div>
            <span className="block text-xs font-medium text-prana-brown">Kompensasi</span>
            {renderAttendanceSkeleton ? (
              <Skeleton className="mt-2 h-5 w-8" />
            ) : (
              <span className="mt-2 block text-base font-semibold tabular-nums text-prana-espresso">+{compUsed}</span>
            )}
          </div>
        </div>
      </header>

      <section className="grid gap-2 rounded-xl border border-prana-sand bg-white p-4 sm:grid-cols-3">
        <div>
          <label htmlFor="attendance-start-date" className="mb-2 block text-sm font-medium text-prana-espresso">
            Dari tanggal
          </label>
          <input
            id="attendance-start-date"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-prana-sand bg-white px-4 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <div>
          <label htmlFor="attendance-end-date" className="mb-2 block text-sm font-medium text-prana-espresso">
            Sampai tanggal
          </label>
          <input
            id="attendance-end-date"
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-prana-sand bg-white px-4 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <div>
          <label htmlFor="attendance-session-filter" className="mb-2 block text-sm font-medium text-prana-espresso">
            Sesi kelas
          </label>
          <select
            id="attendance-session-filter"
            value={sessionFilter}
            onChange={(event) => setSessionFilter(event.target.value as typeof sessionFilter)}
            className="min-h-11 w-full rounded-lg border border-prana-sand bg-white px-4 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          >
            <option value="all">Semua sesi</option>
            <option value="pagi">Pagi</option>
            <option value="sore">Sore</option>
          </select>
        </div>
        {invalidDateRange && (
          <p role="alert" className="text-sm font-medium text-rose-800 sm:col-span-3">
            Tanggal mulai tidak boleh melewati tanggal akhir.
          </p>
        )}
      </section>

      {/* Attendance List */}
      <section className="overflow-hidden rounded-xl border border-prana-sand bg-white">
        {error && (
          <p role="alert" className="border-b border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
            Riwayat kehadiran gagal diperbarui: {error}
          </p>
        )}
        {unavailableHistoryCount > 0 && (
          <p className="border-b border-prana-sand bg-prana-cream p-6 text-sm text-prana-brown">
            Ada {unavailableHistoryCount} absensi sebelumnya yang tercatat, tetapi tanggal dan kelasnya
            tidak tersedia pada data lama.
          </p>
        )}
        {(myAttendances.length === 0 && unavailableHistoryCount === 0) || renderAttendanceSkeleton ? (
          renderAttendanceSkeleton ? (
            <div
              role={showAttendanceSkeleton ? "status" : undefined}
              aria-label={showAttendanceSkeleton ? "Memuat riwayat kehadiran" : undefined}
              aria-hidden={!showAttendanceSkeleton}
              className={`divide-y divide-prana-sand transition-opacity duration-100 motion-reduce:transition-none ${
                showAttendanceSkeleton ? "opacity-100" : "opacity-0"
              }`}
            >
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-6">
                  <div className="flex items-start gap-4">
                    <Skeleton className="mt-1 h-5 w-5 shrink-0 rounded-full" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-4 w-64 max-w-full" />
                    </div>
                  </div>
                  <Skeleton className="h-8 w-32" />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2 py-12 text-center text-sm text-prana-brown">
              <History className="mx-auto h-7 w-7 text-prana-brown" aria-hidden="true" />
              {error ? (
                <p className="font-semibold text-prana-brown">
                  Riwayat belum dapat ditampilkan. Silakan coba kembali.
                </p>
              ) : (
                <>
                  <p className="font-semibold text-prana-brown">Belum ada riwayat kehadiran.</p>
                  <p>Scan QR code di studio untuk mulai mencatat kehadiran kelas yoga Anda.</p>
                </>
              )}
            </div>
          )
        ) : myAttendances.length > 0 && filteredAttendances.length > 0 ? (
          <div className="divide-y divide-prana-sand">
            {filteredAttendances.map((record) => {
              const formattedDate = new Date(record.sessionDate).toLocaleDateString("id-ID", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              });
              const formattedTime = new Date(record.checkInTime).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              });

              return (
                <div
                  key={record.id}
                  className="flex flex-col justify-between gap-4 p-4 transition-colors hover:bg-prana-cream/50 sm:flex-row sm:items-center sm:px-6"
                >
                  <div className="flex items-start gap-4">
                    <CheckCircle2 className="mt-2 h-5 w-5 shrink-0 text-prana-earth" aria-hidden="true" />

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-semibold text-prana-espresso">
                          {record.className}
                        </h4>
                        <span className="rounded-md bg-prana-cream p-2 text-xs font-medium capitalize text-prana-earth">
                          Sesi {record.sessionType}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-prana-brown">
                        <span>Instruktur: <strong>{record.tutorName}</strong></span>
                        <span>Tanggal: <strong>{formattedDate}</strong></span>
                        <span>Waktu Scan: <strong>Pukul {formattedTime}</strong></span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-left sm:self-center sm:text-right">
                    <span
                      className={`inline-block rounded-md p-2 text-xs font-semibold ${
                        record.quotaTypeUsed === "reguler"
                          ? "bg-prana-cream text-prana-earth border border-prana-sand"
                          : "bg-prana-cream text-prana-espresso border border-amber-200"
                      }`}
                    >
                      -1 Kuota {record.quotaTypeUsed.toUpperCase()}
                    </span>
                    <div className="mt-2 text-xs text-prana-brown">
                      {record.verifiedBy === "qr_scanner"
                        ? "Terverifikasi QR Kamera"
                        : "Bantuan Manual"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : myAttendances.length > 0 ? (
          <p className="p-8 text-center text-sm text-prana-brown">
            Tidak ada kehadiran yang cocok dengan filter.
          </p>
        ) : null}
      </section>
    </div>
  );
};
