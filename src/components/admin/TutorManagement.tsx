"use client";

import React, { useEffect, useState } from "react";
import { useYoga } from "@/context/YogaContext";
import { saveAdminTutorUpdates } from "@/lib/firebase-auth-client";
import type { Tutor } from "@/types/yoga";
import { RefreshCw } from "lucide-react";

export const TutorManagement: React.FC = () => {
  const {
    tutors,
    tutorsLoading,
    tutorDataError,
    refreshAdminTutors,
    updateAdminTutor,
    showToast,
  } = useYoga();
  const [savingTutorId, setSavingTutorId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void refreshAdminTutors(true);
  }, [refreshAdminTutors]);

  const handleSave = async (event: React.FormEvent<HTMLFormElement>, tutor: Tutor) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const bio = String(formData.get("bio") ?? "").trim();
    const specialties = String(formData.get("specialties") ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const active = formData.get("active") === "on";

    if (!name || savingTutorId) return;
    if (tutor.active !== false && !active && !window.confirm(`Nonaktifkan akun tutor ${tutor.name}?`)) {
      return;
    }
    setError(null);
    setSavingTutorId(tutor.id);
    try {
      const saved = await saveAdminTutorUpdates(tutor.id, {
        name,
        phone,
        bio,
        specialties,
        ...(active !== (tutor.active !== false) ? { active } : {}),
      });
      updateAdminTutor(saved);
      showToast(`Profil tutor ${saved.name} berhasil diperbarui.`, "success");
    } catch (saveError: unknown) {
      console.error("Could not save tutor profile:", saveError);
      setError(saveError instanceof Error ? saveError.message : "Profil tutor gagal diperbarui.");
    } finally {
      setSavingTutorId(null);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 border-b border-prana-sand pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-prana-espresso">Manajemen tutor</h2>
          <p className="mt-1 text-sm text-prana-brown">
            Perbarui informasi tutor yang sudah terdaftar atau nonaktifkan akses akunnya.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshAdminTutors(true)}
          disabled={tutorsLoading}
          className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg border border-prana-sand bg-white px-4 text-sm font-semibold text-prana-earth transition-colors hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth disabled:cursor-wait disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 ${tutorsLoading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {tutorsLoading ? "Memuat…" : "Muat ulang"}
        </button>
      </header>
      {(error || tutorDataError) && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error ?? tutorDataError}
        </p>
      )}
      {tutorsLoading ? (
        <p role="status" className="rounded-xl border border-prana-sand bg-white p-4 text-sm text-prana-brown">
          Memuat profil tutor…
        </p>
      ) : tutors.length === 0 ? (
        <p className="rounded-xl border border-prana-sand bg-white p-4 text-sm text-prana-brown">
          Belum ada profil tutor. Akun tutor perlu dibuat terlebih dahulu melalui Firebase Authentication dan profil di Firestore.
        </p>
      ) : (
        <div className="space-y-3">
          {tutors.map((tutor) => (
            <form
              key={tutor.id}
              onSubmit={(event) => void handleSave(event, tutor)}
              className="space-y-4 rounded-xl border border-prana-sand bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-prana-espresso">{tutor.name}</h3>
                  <p className="text-sm text-prana-brown">{tutor.email}</p>
                </div>
                <span className="rounded-md bg-prana-cream px-2 py-1 text-sm font-medium text-prana-earth">
                  {tutor.active === false ? "Nonaktif" : "Aktif"}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={`tutor-name-${tutor.id}`} className="mb-1 block text-sm font-medium text-prana-espresso">
                    Nama
                  </label>
                  <input
                    id={`tutor-name-${tutor.id}`}
                    name="name"
                    required
                    maxLength={100}
                    defaultValue={tutor.name}
                    className="min-h-11 w-full rounded-lg border border-prana-sand px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                  />
                </div>
                <div>
                  <label htmlFor={`tutor-phone-${tutor.id}`} className="mb-1 block text-sm font-medium text-prana-espresso">
                    Telepon
                  </label>
                  <input
                    id={`tutor-phone-${tutor.id}`}
                    name="phone"
                    type="tel"
                    maxLength={30}
                    defaultValue={tutor.phone}
                    className="min-h-11 w-full rounded-lg border border-prana-sand px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`tutor-bio-${tutor.id}`} className="mb-1 block text-sm font-medium text-prana-espresso">
                    Bio
                  </label>
                  <textarea
                    id={`tutor-bio-${tutor.id}`}
                    name="bio"
                    maxLength={500}
                    rows={2}
                    defaultValue={tutor.bio}
                    className="w-full rounded-lg border border-prana-sand px-3 py-2 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor={`tutor-specialties-${tutor.id}`} className="mb-1 block text-sm font-medium text-prana-espresso">
                    Spesialisasi (pisahkan dengan koma)
                  </label>
                  <input
                    id={`tutor-specialties-${tutor.id}`}
                    name="specialties"
                    maxLength={500}
                    defaultValue={tutor.specialties?.join(", ") ?? ""}
                    className="min-h-11 w-full rounded-lg border border-prana-sand px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-prana-sand pt-3">
                <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-prana-espresso">
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={tutor.active !== false}
                    className="h-4 w-4 accent-prana-earth"
                  />
                  Akun tutor aktif
                </label>
                <button
                  type="submit"
                  disabled={savingTutorId === tutor.id}
                  className="min-h-11 rounded-lg bg-prana-earth px-4 text-sm font-semibold text-white hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth disabled:cursor-wait disabled:opacity-60"
                >
                  {savingTutorId === tutor.id ? "Menyimpan…" : "Simpan tutor"}
                </button>
              </div>
            </form>
          ))}
        </div>
      )}
    </div>
  );
};
