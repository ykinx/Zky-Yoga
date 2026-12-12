"use client";

import React, { useState } from "react";
import { useYoga } from "@/context/YogaContext";
import { DayOfWeek } from "@/types/yoga";
import { Clock, MapPin, AlertTriangle } from "lucide-react";

export const MemberSchedule: React.FC = () => {
  const { weeklySchedules, dailySessions, tutors } = useYoga();

  const DAYS: DayOfWeek[] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];
  const [selectedDay, setSelectedDay] = useState<string>("all");

  const filteredDays = selectedDay === "all" ? DAYS : [selectedDay as DayOfWeek];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-prana-espresso">
            Jadwal kelas mingguan
          </h2>
          <p className="mt-1 text-sm text-prana-brown">
            Jadwal kelas Senin sampai Jumat.
          </p>
        </div>

        {/* Day Filter - Horizontal swipe on mobile */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 no-scrollbar -mx-1 px-1">
          <button
            onClick={() => setSelectedDay("all")}
            aria-pressed={selectedDay === "all"}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors ${
              selectedDay === "all"
                ? "bg-prana-earth text-white"
                : "border border-prana-sand bg-white text-prana-earth hover:bg-prana-cream"
            }`}
          >
            Semua Hari
          </button>
          {DAYS.map((d) => (
            <button
              key={d}
              onClick={() => setSelectedDay(d)}
              aria-pressed={selectedDay === d}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors ${
                selectedDay === d
                  ? "bg-prana-earth text-white"
                  : "border border-prana-sand bg-white text-prana-earth hover:bg-prana-cream"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Schedules */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filteredDays.map((day) => {
          const morningItem = weeklySchedules.find(
            (s) => s.dayOfWeek === day && s.sessionType === "pagi"
          );
          const afternoonItem = weeklySchedules.find(
            (s) => s.dayOfWeek === day && s.sessionType === "sore"
          );

          // Check if any daily session today or this week is cancelled for transparency
          const cancelledSessionForDay = dailySessions.find(
            (s) => s.dayOfWeek === day && s.status === "cancelled"
          );

          return (
            <div
              key={day}
              className="flex flex-col space-y-3 rounded-xl border border-prana-sand bg-white p-4"
            >
              <div className="pb-2 border-b border-prana-peach flex items-center justify-between">
                <span className="font-semibold text-prana-espresso">{day}</span>
                <span className="text-sm text-prana-brown">Jadwal kelas</span>
              </div>

              {/* Sesi Pagi Card */}
              {morningItem && (
                <div className="flex flex-1 flex-col justify-between rounded-lg border border-prana-sand p-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="rounded-md bg-prana-cream px-2 py-1 text-xs font-medium text-prana-earth">
                        Pagi
                      </span>
                      <span className="text-sm font-medium tabular-nums text-prana-earth">
                        {morningItem.timeRange}
                      </span>
                    </div>

                    <h4 className="line-clamp-1 text-sm font-semibold text-prana-espresso">
                      {morningItem.className}
                    </h4>

                    <div className="mt-2 space-y-1 text-sm text-prana-brown">
                      <div>
                        Instruktur:{" "}
                        <strong className="font-medium text-prana-espresso">
                          {tutors.find((t) => t.id === morningItem.tutorId)?.name || "Tutor"}
                        </strong>
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        <span>{morningItem.room}</span>
                      </div>
                    </div>

                    <p className="mt-2 line-clamp-2 text-sm leading-5 text-prana-brown">
                      {morningItem.description}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-prana-sand pt-2 text-sm text-prana-brown">
                    <span className="font-medium text-prana-earth">
                      {morningItem.level}
                    </span>
                    <span>Maks. {morningItem.maxCapacity} peserta</span>
                  </div>
                </div>
              )}

              {/* Sesi Sore Card */}
              {afternoonItem && (
                <div className="flex flex-1 flex-col justify-between rounded-lg border border-prana-sand p-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="rounded-md bg-prana-cream px-2 py-1 text-xs font-medium text-prana-earth">
                        Sore
                      </span>
                      <span className="text-sm font-medium tabular-nums text-prana-earth">
                        {afternoonItem.timeRange}
                      </span>
                    </div>

                    <h4 className="line-clamp-1 text-sm font-semibold text-prana-espresso">
                      {afternoonItem.className}
                    </h4>

                    <div className="mt-2 space-y-1 text-sm text-prana-brown">
                      <div>
                        Instruktur:{" "}
                        <strong className="font-medium text-prana-espresso">
                          {tutors.find((t) => t.id === afternoonItem.tutorId)?.name || "Tutor"}
                        </strong>
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="h-4 w-4" aria-hidden="true" />
                        <span>{afternoonItem.room}</span>
                      </div>
                    </div>

                    <p className="mt-2 line-clamp-2 text-sm leading-5 text-prana-brown">
                      {afternoonItem.description}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-prana-sand pt-2 text-sm text-prana-brown">
                    <span className="font-medium text-prana-earth">
                      {afternoonItem.level}
                    </span>
                    <span>Maks. {afternoonItem.maxCapacity} peserta</span>
                  </div>
                </div>
              )}

              {/* Notice if any class cancelled this week */}
              {cancelledSessionForDay && (
                <div className="flex items-start gap-2 border-t border-prana-sand pt-3 text-sm text-prana-espresso">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-prana-earth" />
                  <p>
                    Kelas {cancelledSessionForDay.className} (
                    {cancelledSessionForDay.sessionType}) dibatalkan. Kompensasi otomatis telah
                    ditambahkan ke akun Anda.
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
