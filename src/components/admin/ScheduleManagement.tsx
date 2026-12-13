"use client";

import React, { useEffect, useState } from "react";
import { useYoga } from "@/context/YogaContext";
import { DayOfWeek, SessionType, WeeklyScheduleTemplate } from "@/types/yoga";
import {
  Calendar,
  Clock,
  Plus,
  Edit,
  Trash2,
  Users,
  Sun,
  Moon,
  Sparkles,
  X,
  MapPin,
} from "lucide-react";
import { StudioHolidayCalendar } from "@/components/admin/StudioHolidayCalendar";
import { Skeleton, useDelayedSkeleton } from "@/components/common/Skeleton";

const CLASS_OPTIONS: Record<DayOfWeek, Record<SessionType, string[]>> = {
  Senin: {
    pagi: ["Inside Flow"],
    sore: ["Yoga for Beginner"],
  },
  Selasa: {
    pagi: ["Alignment Hatha"],
    sore: ["Alignment Hatha"],
  },
  Rabu: {
    pagi: ["Stretch & Release"],
    sore: ["Stretch & Release"],
  },
  Kamis: {
    pagi: ["Hatha / Slow Vinyasa"],
    sore: ["Hatha / Slow Vinyasa"],
  },
  Jumat: {
    pagi: ["Yin Yoga"],
    sore: ["Alignment Hatha"],
  },
};

export const ScheduleManagement: React.FC = () => {
  const {
    weeklySchedules,
    tutors,
    tutorsLoading,
    tutorDataError,
    refreshAdminTutors,
    showToast,
    addWeeklySchedule,
    updateWeeklySchedule,
    deleteWeeklySchedule,
  } = useYoga();

  const DAYS: DayOfWeek[] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];
  const activeTutors = tutors.filter((tutor) => tutor.active !== false);

  const [selectedDayFilter, setSelectedDayFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<WeeklyScheduleTemplate | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form State
  const [formDay, setFormDay] = useState<DayOfWeek>("Senin");
  const [formSessionType, setFormSessionType] = useState<SessionType>("pagi");
  const [formTimeRange, setFormTimeRange] = useState("07:30 - 09:00");
  const [formClassName, setFormClassName] = useState("");
  const [formTutorId, setFormTutorId] = useState("");
  const [formRoom, setFormRoom] = useState("Studio Shanti (Utama)");
  const [formMaxCapacity, setFormMaxCapacity] = useState(15);
  const [formLevel, setFormLevel] = useState<"Semua Level" | "Pemula" | "Menengah" | "Lanjutan">("Semua Level");
  const [formDescription, setFormDescription] = useState("");

  useEffect(() => {
    void refreshAdminTutors(true);
  }, [refreshAdminTutors]);

  const handleOpenAdd = () => {
    if (tutorsLoading || activeTutors.length === 0) {
      showToast(
        tutorDataError ??
          (tutorsLoading
            ? "Daftar tutor masih dimuat. Coba beberapa saat lagi."
            : "Belum ada profil tutor. Tambahkan profil tutor sebelum membuat jadwal."),
        "error"
      );
      return;
    }

    setEditingSchedule(null);
    setFormDay("Senin");
    setFormSessionType("pagi");
    setFormTimeRange("07:30 - 09:00");
    setFormClassName(CLASS_OPTIONS.Senin.pagi[0]);
    setFormTutorId(activeTutors[0].id);
    setFormRoom("Studio Shanti (Utama)");
    setFormMaxCapacity(15);
    setFormLevel("Semua Level");
    setFormDescription("");
    setModalOpen(true);
  };

  const handleOpenEdit = (sched: WeeklyScheduleTemplate) => {
    setEditingSchedule(sched);
    setFormDay(sched.dayOfWeek);
    setFormSessionType(sched.sessionType);
    setFormTimeRange(sched.timeRange);
    setFormClassName(sched.className);
    setFormTutorId(sched.tutorId);
    setFormRoom(sched.room);
    setFormMaxCapacity(sched.maxCapacity);
    setFormLevel(sched.level);
    setFormDescription(sched.description);
    setModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formClassName.trim()) {
      alert("Silakan masukkan nama kelas yoga.");
      return;
    }

    setIsSaving(true);
    try {
      const saved = editingSchedule
        ? await updateWeeklySchedule(editingSchedule.id, {
            dayOfWeek: formDay,
            sessionType: formSessionType,
            timeRange: formTimeRange,
            className: formClassName.trim(),
            tutorId: formTutorId,
            room: formRoom,
            maxCapacity: formMaxCapacity,
            level: formLevel,
            description: formDescription,
          })
        : await addWeeklySchedule({
            dayOfWeek: formDay,
            sessionType: formSessionType,
            timeRange: formTimeRange,
            className: formClassName.trim(),
            tutorId: formTutorId,
            room: formRoom,
            maxCapacity: formMaxCapacity,
            level: formLevel,
            description: formDescription,
          });

      if (saved) setModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const filteredDays = selectedDayFilter === "all" ? DAYS : [selectedDayFilter as DayOfWeek];
  const classOptions = CLASS_OPTIONS[formDay][formSessionType];
  const availableClassOptions =
    formClassName && !classOptions.includes(formClassName)
      ? [...classOptions, formClassName]
      : classOptions;
  const isLoadingEmptyTutorList = tutorsLoading && activeTutors.length === 0;
  const showTutorSkeleton = useDelayedSkeleton(isLoadingEmptyTutorList);
  const renderTutorSkeleton = isLoadingEmptyTutorList || showTutorSkeleton;

  return (
    <div className="space-y-6">
      {/* Header */}
    <header className="flex flex-col gap-2 border-b border-prana-sand pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
        <h2 className="text-xl font-semibold text-prana-espresso">Jadwal kelas</h2>
        <p className="mt-2 text-sm text-prana-brown">
          Atur waktu kelas, instruktur, ruangan, dan kapasitas studio.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          disabled={tutorsLoading || activeTutors.length === 0}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-prana-earth px-4 text-sm font-semibold text-white transition-colors hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Tambah jadwal</span>
        </button>
    </header>

      {renderTutorSkeleton ? (
        <div
          role={showTutorSkeleton ? "status" : undefined}
          aria-label={showTutorSkeleton ? "Memuat profil tutor" : undefined}
          aria-hidden={!showTutorSkeleton}
          className={`rounded-xl border border-prana-sand bg-prana-cream p-4 transition-opacity duration-100 motion-reduce:transition-none ${
            showTutorSkeleton ? "opacity-100" : "opacity-0"
          }`}
        >
          <Skeleton className="h-4 w-40" />
        </div>
      ) : tutorDataError ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {tutorDataError}
        </p>
      ) : !tutorsLoading && activeTutors.length === 0 ? (
        <p className="rounded-xl border border-prana-sand bg-prana-cream p-4 text-sm text-prana-brown">
          Profil tutor belum ditemukan. Akun tutor harus memiliki dokumen profil di koleksi Firestore{" "}
          <strong>tutors</strong>; role akun saja belum cukup untuk ditampilkan di daftar instruktur.
        </p>
      ) : null}

      <StudioHolidayCalendar />

      {/* Day Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        <button
          onClick={() => setSelectedDayFilter("all")}
          className={`p-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
            selectedDayFilter === "all"
              ? "bg-prana-espresso text-white"
              : "bg-prana-offwhite text-prana-brown border border-prana-sand hover:bg-prana-offwhite"
          }`}
        >
          Semua Hari (Senin - Jumat)
        </button>
        {DAYS.map((day) => (
          <button
            key={day}
            onClick={() => setSelectedDayFilter(day)}
            className={`p-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedDayFilter === day
                ? "bg-prana-earth text-white"
                : "bg-prana-offwhite text-prana-brown border border-prana-sand hover:bg-prana-offwhite"
            }`}
          >
            {day}
          </button>
        ))}
      </div>

      {/* Weekly Visual Grid / Calendar */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {filteredDays.map((day) => {
          const morningClass = weeklySchedules.find(
            (s) => s.dayOfWeek === day && s.sessionType === "pagi"
          );
          const afternoonClass = weeklySchedules.find(
            (s) => s.dayOfWeek === day && s.sessionType === "sore"
          );

          return (
            <div
              key={day}
              className="bg-prana-offwhite rounded-3xl border border-prana-peach p-4 shadow-sm flex flex-col space-y-2"
            >
              <div className="pb-2 border-b border-prana-peach flex items-center justify-between">
                <span className="font-serif font-bold text-base text-prana-espresso">{day}</span>
                <span className="text-[10px] font-semibold text-prana-brown/70 uppercase tracking-wider">
                  2 Sesi Tetap
                </span>
              </div>

              {/* Sesi Pagi */}
              <div className="p-4 rounded-2xl bg-prana-cream/60 border border-amber-200/80 flex flex-col justify-between flex-1">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider p-2 rounded-full bg-amber-200 text-prana-espresso">
                      <Sun className="w-3 h-3 text-amber-700" /> Sesi Pagi
                    </span>
                    <span className="text-[11px] font-mono text-prana-brown font-medium">
                      {morningClass?.timeRange || "07:30 - 09:00"}
                    </span>
                  </div>

                  {morningClass ? (
                    <div>
                      <h4 className="font-bold text-prana-espresso text-xs line-clamp-1">
                        {morningClass.className}
                      </h4>
                      <div className="mt-2 text-[11px] text-prana-brown space-y-2">
                        <div className="flex items-center gap-2 text-prana-earth font-medium">
                          <span>Instruktur:</span>
                          <strong>
                            {tutors.find((t) => t.id === morningClass.tutorId)?.name || "Tutor"}
                          </strong>
                        </div>
                        <div className="text-[10px] text-prana-brown">
                          {morningClass.room} • Max {morningClass.maxCapacity} Peserta
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="py-4 text-center text-prana-brown/70 text-xs">Belum ada kelas</div>
                  )}
                </div>

                {morningClass && (
                  <div className="mt-2 pt-2 border-t border-amber-200/60 flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleOpenEdit(morningClass)}
                      className="p-2 text-prana-brown hover:text-prana-espresso hover:bg-amber-100 rounded-md"
                      title="Edit Sesi"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Hapus jadwal kelas ${morningClass.className}?`)) {
                          deleteWeeklySchedule(morningClass.id);
                        }
                      }}
                      className="p-2 text-prana-brown/70 hover:text-rose-600 hover:bg-rose-50 rounded-md"
                      title="Hapus Sesi"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Sesi Sore */}
              <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 flex flex-col justify-between flex-1">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider p-2 rounded-full bg-indigo-200 text-indigo-900">
                      <Moon className="w-3 h-3 text-indigo-700" /> Sesi Sore
                    </span>
                    <span className="text-[11px] font-mono text-prana-brown font-medium">
                      {afternoonClass?.timeRange || "17:30 - 19:00"}
                    </span>
                  </div>

                  {afternoonClass ? (
                    <div>
                      <h4 className="font-bold text-prana-espresso text-xs line-clamp-1">
                        {afternoonClass.className}
                      </h4>
                      <div className="mt-2 text-[11px] text-prana-brown space-y-2">
                        <div className="flex items-center gap-2 text-indigo-900 font-medium">
                          <span>Instruktur:</span>
                          <strong>
                            {tutors.find((t) => t.id === afternoonClass.tutorId)?.name || "Tutor"}
                          </strong>
                        </div>
                        <div className="text-[10px] text-prana-brown">
                          {afternoonClass.room} • Max {afternoonClass.maxCapacity} Peserta
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="py-4 text-center text-prana-brown/70 text-xs">Belum ada kelas</div>
                  )}
                </div>

                {afternoonClass && (
                  <div className="mt-2 pt-2 border-t border-indigo-200/60 flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleOpenEdit(afternoonClass)}
                      className="p-2 text-prana-brown hover:text-prana-espresso hover:bg-indigo-100 rounded-md"
                      title="Edit Sesi"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Hapus jadwal kelas ${afternoonClass.className}?`)) {
                          deleteWeeklySchedule(afternoonClass.id);
                        }
                      }}
                      className="p-2 text-prana-brown/70 hover:text-rose-600 hover:bg-rose-50 rounded-md"
                      title="Hapus Sesi"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* MODAL: Tambah / Edit Jadwal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-prana-espresso/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-prana-offwhite w-full max-w-md rounded-3xl shadow-2xl border border-prana-sand overflow-hidden flex flex-col">
            <div className="bg-prana-espresso text-white p-6 relative">
              <button
                onClick={() => setModalOpen(false)}
                disabled={isSaving}
                className="absolute top-5 right-5 p-2 rounded-full bg-prana-offwhite/10 hover:bg-prana-offwhite/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-prana-gold text-xs font-semibold uppercase tracking-wider mb-2">
                <Calendar className="w-4 h-4" />
                <span>Pengaturan Jadwal Studio</span>
              </div>
              <h3 className="text-xl font-bold font-serif">
                {editingSchedule ? "Ubah Jadwal Kelas" : "Tambah Jadwal Kelas Baru"}
              </h3>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Hari
                  </label>
                  <select
                    value={formDay}
                    onChange={(e) => {
                      const day = e.target.value as DayOfWeek;
                      setFormDay(day);
                      setFormClassName(CLASS_OPTIONS[day][formSessionType][0]);
                    }}
                    className="w-full p-2 rounded-xl border border-prana-sand font-semibold"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Sesi Waktu
                  </label>
                  <select
                    value={formSessionType}
                    onChange={(e) => {
                      const st = e.target.value as SessionType;
                      setFormSessionType(st);
                      if (st === "pagi") setFormTimeRange("07:30 - 09:00");
                      else setFormTimeRange("17:30 - 19:00");
                      setFormClassName(CLASS_OPTIONS[formDay][st][0]);
                    }}
                    className="w-full p-2 rounded-xl border border-prana-sand font-semibold"
                  >
                    <option value="pagi">Sesi Pagi</option>
                    <option value="sore">Sesi Sore</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="className"
                  className="block font-semibold text-prana-earth uppercase tracking-wider mb-2"
                >
                  Nama Kelas Yoga <span className="text-rose-500">*</span>
                </label>
                <select
                  id="className"
                  required
                  value={formClassName}
                  onChange={(e) => setFormClassName(e.target.value)}
                  className="w-full p-2 rounded-xl border border-prana-sand text-prana-espresso"
                >
                  {availableClassOptions.map((className) => (
                    <option key={className} value={className}>
                      {className}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Jam Kelas
                  </label>
                  <input
                    type="text"
                    required
                    value={formTimeRange}
                    onChange={(e) => setFormTimeRange(e.target.value)}
                    className="w-full p-2 rounded-xl border border-prana-sand font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Instruktur / Tutor
                  </label>
                  <select
                    required
                    value={formTutorId}
                    onChange={(e) => setFormTutorId(e.target.value)}
                    className="w-full p-2 rounded-xl border border-prana-sand font-medium"
                  >
                    {editingSchedule &&
                      !tutors.some((tutor) => tutor.id === formTutorId) && (
                        <option value={formTutorId}>
                          Profil tutor jadwal ini tidak ditemukan
                        </option>
                      )}
                    {activeTutors.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Ruangan
                  </label>
                  <input
                    type="text"
                    value={formRoom}
                    onChange={(e) => setFormRoom(e.target.value)}
                    className="w-full p-2 rounded-xl border border-prana-sand"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Kapasitas Max
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={50}
                    value={formMaxCapacity}
                    onChange={(e) => setFormMaxCapacity(Number(e.target.value))}
                    className="w-full p-2 rounded-xl border border-prana-sand font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Level
                  </label>
                  <select
                    value={formLevel}
                    onChange={(e) =>
                      setFormLevel(e.target.value as "Semua Level" | "Pemula" | "Menengah" | "Lanjutan")
                    }
                    className="w-full p-2 rounded-xl border border-prana-sand"
                  >
                    <option value="Semua Level">Semua Level</option>
                    <option value="Pemula">Pemula</option>
                    <option value="Menengah">Menengah</option>
                    <option value="Lanjutan">Lanjutan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-prana-earth uppercase tracking-wider mb-2">
                  Deskripsi Kelas
                </label>
                <textarea
                  rows={2}
                  placeholder="Karakteristik gerakan, manfaat tubuh..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full p-2 rounded-xl border border-prana-sand"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={isSaving}
                  className="p-4 font-semibold text-prana-brown hover:bg-prana-offwhite rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="p-4 font-bold text-white bg-prana-earth hover:bg-prana-earth rounded-xl shadow-md"
                >
                  {isSaving
                    ? "Menyimpan..."
                    : editingSchedule
                      ? "Simpan Perubahan"
                      : "Tambahkan Jadwal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
