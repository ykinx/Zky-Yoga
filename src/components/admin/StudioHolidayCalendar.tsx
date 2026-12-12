"use client";

import React, { useEffect, useState } from "react";
import { CalendarOff, Plus, Trash2 } from "lucide-react";
import { useYoga } from "@/context/YogaContext";
import { createStudioHoliday, deleteStudioHoliday, fetchStudioHolidays } from "@/lib/firebase-auth-client";
import type { StudioHoliday } from "@/types/yoga";

export const StudioHolidayCalendar: React.FC = () => {
  const { showToast } = useYoga();
  const [holidays, setHolidays] = useState<StudioHoliday[]>([]);
  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshHolidays = async () => {
    const data = await fetchStudioHolidays();
    setHolidays(data);
  };

  useEffect(() => {
    let active = true;
    void fetchStudioHolidays()
      .then((data) => {
        if (active) setHolidays(data);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        const message = loadError instanceof Error ? loadError.message : "Kalender libur gagal dimuat.";
        setError(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!date || !name.trim() || saving) return;

    setSaving(true);
    setError(null);
    try {
      await createStudioHoliday(date, name.trim());
      await refreshHolidays();
      setDate("");
      setName("");
      showToast("Hari libur berhasil ditambahkan.", "success");
    } catch (saveError: unknown) {
      const message = saveError instanceof Error ? saveError.message : "Hari libur gagal disimpan.";
      setError(message);
      showToast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (holiday: StudioHoliday) => {
    if (!window.confirm(`Hapus hari libur "${holiday.name}" pada ${holiday.date}?`)) return;

    setError(null);
    try {
      await deleteStudioHoliday(holiday.date);
      setHolidays((current) => current.filter((item) => item.id !== holiday.id));
      showToast("Hari libur berhasil dihapus.", "success");
    } catch (deleteError: unknown) {
      const message = deleteError instanceof Error ? deleteError.message : "Hari libur gagal dihapus.";
      setError(message);
      showToast(message, "error");
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-prana-peach bg-prana-offwhite p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-prana-cream text-prana-earth">
          <CalendarOff className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h3 className="font-serif text-lg font-bold text-prana-espresso">Hari libur studio</h3>
          <p className="mt-1 text-sm leading-5 text-prana-brown">
            Tanggal ini tidak dapat digunakan untuk membuat sesi baru. Sesi yang sudah dibuat tetap ada
            sampai dibatalkan secara manual.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-end">
        <div>
          <label htmlFor="holiday-date" className="mb-1 block text-sm font-semibold text-prana-earth">
            Tanggal
          </label>
          <input
            id="holiday-date"
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-prana-sand bg-prana-offwhite px-3 text-sm text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <div>
          <label htmlFor="holiday-name" className="mb-1 block text-sm font-semibold text-prana-earth">
            Nama / alasan libur
          </label>
          <input
            id="holiday-name"
            type="text"
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Libur nasional"
            className="min-h-11 w-full rounded-xl border border-prana-sand bg-prana-offwhite px-3 text-sm text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-prana-earth px-4 text-sm font-semibold text-white transition-colors hover:bg-prana-espresso disabled:cursor-wait disabled:opacity-60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {saving ? "Menyimpan…" : "Tambah libur"}
        </button>
      </form>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </p>
      )}

      <div className="divide-y divide-prana-sand rounded-xl border border-prana-sand">
        {loading ? (
          <p className="px-4 py-3 text-sm text-prana-brown" role="status">Memuat kalender libur…</p>
        ) : holidays.length === 0 ? (
          <p className="px-4 py-3 text-sm text-prana-brown">Belum ada hari libur studio.</p>
        ) : (
          holidays.map((holiday) => (
            <div key={holiday.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-prana-espresso">{holiday.name}</p>
                <p className="text-sm text-prana-brown">{holiday.date}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleDelete(holiday)}
                aria-label={`Hapus hari libur ${holiday.name} pada ${holiday.date}`}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-prana-brown hover:bg-prana-cream hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
