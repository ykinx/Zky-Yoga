"use client";

import React, { useEffect, useMemo, useState } from "react";
import { fetchAdminAttendance } from "@/lib/firebase-auth-client";
import { useYoga } from "@/context/YogaContext";
import type { AttendanceRecord } from "@/types/yoga";
import { getStudioDate } from "@/lib/studio-date";
import { Skeleton, useDelayedSkeleton } from "@/components/common/Skeleton";

function getDefaultStartDate() {
  const date = new Date(`${getStudioDate()}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - 29);
  return date.toISOString().slice(0, 10);
}

export const AnalyticsManagement: React.FC = () => {
  const { dailySessions } = useYoga();
  const [startDate, setStartDate] = useState(getDefaultStartDate);
  const [endDate, setEndDate] = useState(getStudioDate);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isTruncated, setIsTruncated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const invalidDateRange = startDate > endDate;

  useEffect(() => {
    let active = true;
    if (invalidDateRange) {
      setRecords([]);
      setError("Tanggal mulai tidak boleh melewati tanggal akhir.");
      setIsLoading(false);
      return () => {
        active = false;
      };
    }

    setIsLoading(true);
    setError(null);
    void fetchAdminAttendance(startDate, endDate)
      .then((report) => {
        if (!active) return;
        setRecords(report.records);
        setIsTruncated(report.truncated);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        console.error("Could not load studio analytics:", loadError);
        setError(loadError instanceof Error ? loadError.message : "Analitik gagal dimuat.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [startDate, endDate, invalidDateRange]);

  const dailyCounts = useMemo(() => {
    const counts = new Map<string, number>();
    records.forEach((record) => counts.set(record.sessionDate, (counts.get(record.sessionDate) ?? 0) + 1));
    return [...counts.entries()]
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .slice(0, 14);
  }, [records]);
  const topClasses = useMemo(() => {
    const counts = new Map<string, number>();
    records.forEach((record) => counts.set(record.className, (counts.get(record.className) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [records]);
  const activeMembers = new Set(records.map((record) => record.memberId)).size;
  const regularUses = records.filter((record) => record.quotaTypeUsed === "reguler").length;
  const compensationUses = records.length - regularUses;
  const sessionsInRange = dailySessions.filter(
    (session) =>
      session.date >= startDate &&
      session.date <= endDate &&
      session.status !== "cancelled"
  );
  const showAnalyticsSkeleton = useDelayedSkeleton(isLoading);
  const renderAnalyticsSkeleton = isLoading || showAnalyticsSkeleton;
  const sessionAttendance = new Map<string, number>();
  records.forEach((record) =>
    sessionAttendance.set(record.sessionId, (sessionAttendance.get(record.sessionId) ?? 0) + 1)
  );
  const totalCapacity = sessionsInRange.reduce((total, session) => total + session.maxCapacity, 0);
  const recordedAttendance = sessionsInRange.reduce(
    (total, session) => total + (sessionAttendance.get(session.id) ?? 0),
    0
  );
  const utilizationPercent =
    totalCapacity > 0 ? Math.round((recordedAttendance / totalCapacity) * 100) : null;
  const maxDailyCount = Math.max(1, ...dailyCounts.map(([, count]) => count));
  const maxClassCount = Math.max(1, ...topClasses.map(([, count]) => count));

  return (
    <div className="space-y-6">
      <header className="border-b border-prana-sand pb-4">
        <h2 className="text-xl font-semibold text-prana-espresso">Analitik studio</h2>
        <p className="mt-2 text-sm text-prana-brown">
          Rekap berbasis catatan kehadiran dan sesi pada rentang tanggal yang dipilih.
        </p>
      </header>

      <section className="grid gap-2 rounded-xl border border-prana-sand bg-white p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="analytics-start-date" className="mb-2 block text-sm font-medium text-prana-espresso">
            Dari tanggal
          </label>
          <input
            id="analytics-start-date"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-prana-sand bg-white px-4 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <div>
          <label htmlFor="analytics-end-date" className="mb-2 block text-sm font-medium text-prana-espresso">
            Sampai tanggal
          </label>
          <input
            id="analytics-end-date"
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-prana-sand bg-white px-4 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </p>
      )}
      {isTruncated && (
        <p role="status" className="rounded-lg border border-prana-sand bg-prana-cream p-4 text-sm text-prana-brown">
          Data dibatasi hingga 5.000 catatan. Persempit rentang tanggal untuk melihat angka lengkap.
        </p>
      )}
      {renderAnalyticsSkeleton ? (
        <div
          role={showAnalyticsSkeleton ? "status" : undefined}
          aria-label={showAnalyticsSkeleton ? "Memuat analitik" : undefined}
          aria-hidden={!showAnalyticsSkeleton}
          className={`space-y-4 transition-opacity duration-100 motion-reduce:transition-none ${
            showAnalyticsSkeleton ? "opacity-100" : "opacity-0"
          }`}
        >
          <section aria-hidden="true" className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="space-y-4 rounded-xl border border-prana-sand bg-white p-4">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-7 w-16" />
                {index === 4 && <Skeleton className="h-4 w-32" />}
              </div>
            ))}
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            {Array.from({ length: 2 }, (_, index) => (
              <section key={index} className="space-y-4 rounded-xl border border-prana-sand bg-white p-4 sm:p-6">
                <Skeleton className="h-5 w-44" />
                {Array.from({ length: index === 0 ? 5 : 4 }, (_, row) => (
                  <div key={row} className="flex items-center gap-2">
                    <Skeleton className="h-4 w-20 shrink-0" />
                    <Skeleton className="h-2 w-full" />
                    {index === 0 && <Skeleton className="h-4 w-6 shrink-0" />}
                  </div>
                ))}
              </section>
            ))}
          </div>
        </div>
      ) : (
        <>
          <section aria-label="Ringkasan analitik" className="grid grid-cols-2 gap-2 lg:grid-cols-5">
            <article className="rounded-xl border border-prana-sand bg-white p-4">
              <p className="text-sm text-prana-brown">Kehadiran</p>
              <p className="mt-2 text-xl font-semibold tabular-nums text-prana-espresso">{records.length}</p>
            </article>
            <article className="rounded-xl border border-prana-sand bg-white p-4">
              <p className="text-sm text-prana-brown">Member hadir</p>
              <p className="mt-2 text-xl font-semibold tabular-nums text-prana-espresso">{activeMembers}</p>
            </article>
            <article className="rounded-xl border border-prana-sand bg-white p-4">
              <p className="text-sm text-prana-brown">Kuota reguler</p>
              <p className="mt-2 text-xl font-semibold tabular-nums text-prana-espresso">{regularUses}</p>
            </article>
            <article className="rounded-xl border border-prana-sand bg-white p-4">
              <p className="text-sm text-prana-brown">Kompensasi terpakai</p>
              <p className="mt-2 text-xl font-semibold tabular-nums text-prana-espresso">{compensationUses}</p>
            </article>
            <article className="rounded-xl border border-prana-sand bg-white p-4">
              <p className="text-sm text-prana-brown">Pemanfaatan kapasitas</p>
              <p className="mt-2 text-xl font-semibold tabular-nums text-prana-espresso">
                {utilizationPercent === null ? "—" : `${utilizationPercent}%`}
              </p>
              <p className="mt-2 text-sm text-prana-brown">
                {recordedAttendance} dari {totalCapacity} tempat tersedia
              </p>
            </article>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-prana-sand bg-white p-4 sm:p-6">
              <h3 className="text-base font-semibold text-prana-espresso">Kehadiran per tanggal</h3>
              {dailyCounts.length === 0 ? (
                <p className="mt-2 text-sm text-prana-brown">Belum ada kehadiran pada periode ini.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {dailyCounts.map(([date, count]) => (
                    <li key={date} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-2 text-sm">
                      <time className="tabular-nums text-prana-brown">{date}</time>
                      <progress
                        value={count}
                        max={maxDailyCount}
                        aria-label={`${date}: ${count} kehadiran`}
                        className="h-2 w-full accent-prana-earth"
                      />
                      <span className="text-right font-semibold tabular-nums text-prana-espresso">{count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="rounded-xl border border-prana-sand bg-white p-4 sm:p-6">
              <h3 className="text-base font-semibold text-prana-espresso">Kelas paling banyak diikuti</h3>
              {topClasses.length === 0 ? (
                <p className="mt-2 text-sm text-prana-brown">Belum ada kelas yang tercatat pada periode ini.</p>
              ) : (
                <ol className="mt-2 space-y-2">
                  {topClasses.map(([className, count]) => (
                    <li key={className} className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate font-medium text-prana-espresso">{className}</span>
                        <span className="shrink-0 tabular-nums text-prana-brown">{count} hadir</span>
                      </div>
                      <progress
                        value={count}
                        max={maxClassCount}
                        aria-label={`${className}: ${count} kehadiran`}
                        className="h-2 w-full accent-prana-earth"
                      />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
