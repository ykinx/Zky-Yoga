"use client";

import React from "react";
import { ArrowRight, Clock, MapPin, QrCode } from "lucide-react";
import { useYoga } from "@/context/YogaContext";
import type { DayOfWeek, WeeklyScheduleTemplate } from "@/types/yoga";
import type { MemberSubTab } from "@/components/member/MemberDashboard";

interface UpcomingClass {
  date: Date;
  schedule: WeeklyScheduleTemplate;
}

const DAY_OF_WEEK_BY_INDEX: Partial<Record<number, DayOfWeek>> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
};

function getUpcomingClasses(schedules: WeeklyScheduleTemplate[], today: Date): UpcomingClass[] {
  const upcoming: UpcomingClass[] = [];

  for (let offset = 0; offset < 7 && upcoming.length < 2; offset += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset, 12);
    const dayOfWeek = DAY_OF_WEEK_BY_INDEX[date.getDay()];
    if (!dayOfWeek) continue;

    const daySchedules = schedules
      .filter((schedule) => schedule.dayOfWeek === dayOfWeek)
      .sort((a, b) => a.timeRange.localeCompare(b.timeRange));

    for (const schedule of daySchedules) {
      upcoming.push({ date, schedule });
      if (upcoming.length === 2) break;
    }
  }

  return upcoming;
}

export function MemberMobileHome({
  onTabChange,
}: {
  onTabChange: (tab: MemberSubTab) => void;
}) {
  const { currentMember, weeklySchedules } = useYoga();
  if (!currentMember) return null;

  const today = new Date();
  const upcomingClasses = getUpcomingClasses(weeklySchedules, today);
  const remainingQuota = Math.min(10, Math.max(0, currentMember.regularQuota));
  const firstName = currentMember.name.trim().split(/\s+/)[0] || "Member";

  return (
    <div className="mx-auto w-full max-w-[1360px] space-y-6">
      <header className="flex items-center justify-between border-b border-prana-sand pb-4">
        <div>
          <h1 className="text-xl font-semibold text-prana-espresso">Halo, {firstName}</h1>
          <p className="mt-2 text-sm text-prana-brown">Ringkasan kelas dan membership Anda.</p>
        </div>
        <button
          type="button"
          onClick={() => onTabChange("profile")}
          className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-prana-sand bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          aria-label="Buka profil"
        >
          <img
            src="/zky-yoga-member-default.png"
            alt={`Foto profil ${firstName}`}
            className="h-full w-full object-cover"
          />
        </button>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-prana-sand bg-white p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-prana-espresso">Sisa kuota kelas</h2>
              <p className="mt-2 text-sm text-prana-brown">
                Berlaku sampai {currentMember.membershipValidUntil}
              </p>
            </div>
            <p className="shrink-0 text-right">
              <strong className="text-3xl font-semibold tabular-nums text-prana-earth">
                {remainingQuota}
              </strong>
              <span className="ml-2 text-sm text-prana-brown">/ 10</span>
            </p>
          </div>
          <div className="mt-4 flex gap-6 border-t border-prana-sand pt-4 text-sm">
            <p>
              <span className="block text-prana-brown">Sudah hadir</span>
              <strong className="mt-2 block text-base text-prana-espresso">
                {currentMember.totalAttended}
              </strong>
            </p>
            <p>
              <span className="block text-prana-brown">Kompensasi</span>
              <strong className="mt-2 block text-base text-prana-espresso">
                {currentMember.compensationQuota}
              </strong>
            </p>
          </div>
        </section>

        {currentMember.status === "active" && !currentMember.archivedAt && (
          <section className="flex flex-col justify-between gap-4 rounded-xl border border-prana-sand bg-white p-4 sm:p-6">
            <div>
              <h2 className="text-base font-semibold text-prana-espresso">Absensi kelas</h2>
              <p className="mt-2 text-sm text-prana-brown">
                Pindai QR di studio saat kelas berlangsung.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onTabChange("qr_scan")}
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-prana-earth px-4 text-sm font-semibold text-white transition-colors hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth focus-visible:ring-offset-2"
            >
              <QrCode className="h-5 w-5" aria-hidden="true" />
              Scan QR
            </button>
          </section>
        )}
      </div>

      {currentMember.status === "active" && !currentMember.archivedAt && (
        <section className="rounded-xl border border-prana-sand bg-white p-4 sm:p-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-prana-espresso">Jadwal kelas</h2>
            <button
              type="button"
              onClick={() => onTabChange("schedule")}
              className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium text-prana-earth hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            >
              Lihat semua <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {upcomingClasses.length > 0 ? (
            <div className="divide-y divide-prana-sand">
              {upcomingClasses.map(({ date, schedule }) => (
                <button
                  key={`${date.toISOString()}-${schedule.id}`}
                  type="button"
                  onClick={() => onTabChange("schedule")}
                  className="flex min-h-16 w-full items-center gap-2 py-4 text-left transition-colors hover:bg-prana-cream/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-prana-earth"
                >
                  <span className="w-16 shrink-0 text-sm font-semibold text-prana-earth">
                    {date.toLocaleDateString("id-ID", { weekday: "short" }).replace(".", "")}
                    <span className="mt-2 block text-xs font-normal text-prana-brown">
                      {date.getDate()}{" "}
                      {date.toLocaleDateString("id-ID", { month: "short" }).replace(".", "")}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-prana-espresso">
                      {schedule.className}
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm text-prana-brown">
                      <span className="flex items-center gap-2">
                        <Clock className="h-4 w-4" aria-hidden="true" />
                        {schedule.timeRange}
                      </span>
                      <span className="flex items-center gap-2">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        {schedule.room}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="py-6 text-sm text-prana-brown">Belum ada jadwal kelas mendatang.</p>
          )}
        </section>
      )}
    </div>
  );
}
