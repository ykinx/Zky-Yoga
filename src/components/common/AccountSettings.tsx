"use client";

import React, { useEffect, useState } from "react";
import { useYoga } from "@/context/YogaContext";
import { changeOwnPassword, fetchOwnProfile } from "@/lib/firebase-auth-client";
import type { OwnProfileUpdate } from "@/lib/firebase-auth-client";
import { Loader2, LogOut } from "lucide-react";

interface AccountSettingsProps {
  onLogout?: () => void;
  isLoggingOut?: boolean;
}

export const AccountSettings: React.FC<AccountSettingsProps> = ({
  onLogout,
  isLoggingOut = false,
}) => {
  const {
    currentRole,
    currentAdminName,
    currentMember,
    currentTutor,
    updateOwnProfile,
    showToast,
  } = useYoga();
  const [name, setName] = useState(
    currentRole === "member"
      ? currentMember?.name ?? ""
      : currentRole === "tutor"
        ? currentTutor?.name ?? ""
        : currentAdminName
  );
  const [phone, setPhone] = useState(
    currentRole === "member" ? currentMember?.phone ?? "" : currentTutor?.phone ?? ""
  );
  const [bio, setBio] = useState(currentTutor?.bio ?? "");
  const [specialties, setSpecialties] = useState(currentTutor?.specialties?.join(", ") ?? "");
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchOwnProfile()
      .then((profile) => {
        if (!active) return;
        setName(profile.name);
        setPhone(profile.phone ?? "");
        setBio(profile.bio ?? "");
        setSpecialties(profile.specialties?.join(", ") ?? "");
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load account settings:", error);
        setProfileError(
          error instanceof Error ? error.message : "Profil gagal dimuat dari server."
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const handleProfileSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError(null);
    setIsSavingProfile(true);
    const profile: OwnProfileUpdate = {
      name,
      phone,
      ...(currentRole === "tutor"
        ? {
            bio,
            specialties: specialties
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
          }
        : {}),
    };
    try {
      if (await updateOwnProfile(profile)) {
        setProfileError(null);
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError(null);
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi password baru tidak cocok.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("Password baru harus berisi minimal 6 karakter.");
      return;
    }

    setIsSavingPassword(true);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password berhasil diubah.", "success");
    } catch (error: unknown) {
      console.error("Could not change account password:", error);
      setPasswordError(
        error instanceof Error ? error.message : "Password gagal diubah. Silakan coba kembali."
      );
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <header className="border-b border-prana-sand pb-4">
        <h2 className="text-xl font-semibold text-prana-espresso">Pengaturan profil</h2>
        <p className="mt-1 text-sm text-prana-brown">
          Perbarui informasi akun dan kelola password Anda.
        </p>
      </header>

      <form onSubmit={handleProfileSubmit} className="space-y-4 rounded-xl border border-prana-sand bg-white p-4 sm:p-5">
        <h3 className="text-base font-semibold text-prana-espresso">Informasi profil</h3>
        {profileError && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {profileError}
          </p>
        )}
        <div>
          <label htmlFor="account-name" className="mb-1 block text-sm font-medium text-prana-espresso">
            Nama
          </label>
          <input
            id="account-name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        {currentRole !== "admin" && (
          <div>
            <label htmlFor="account-phone" className="mb-1 block text-sm font-medium text-prana-espresso">
              Nomor telepon
            </label>
            <input
              id="account-phone"
              type="tel"
              autoComplete="tel"
              maxLength={30}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            />
          </div>
        )}
        {currentRole === "tutor" && (
          <>
            <div>
              <label htmlFor="account-bio" className="mb-1 block text-sm font-medium text-prana-espresso">
                Tentang saya
              </label>
              <textarea
                id="account-bio"
                maxLength={500}
                rows={3}
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                className="w-full rounded-lg border border-prana-sand bg-white px-3 py-2 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
              />
            </div>
            <div>
              <label htmlFor="account-specialties" className="mb-1 block text-sm font-medium text-prana-espresso">
                Spesialisasi
              </label>
              <input
                id="account-specialties"
                maxLength={500}
                value={specialties}
                onChange={(event) => setSpecialties(event.target.value)}
                aria-describedby="specialties-hint"
                className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
              />
              <p id="specialties-hint" className="mt-1 text-sm text-prana-brown">
                Pisahkan setiap spesialisasi dengan koma.
              </p>
            </div>
          </>
        )}
        <button
          type="submit"
          disabled={isSavingProfile}
          className="min-h-11 rounded-lg bg-prana-earth px-4 text-sm font-semibold text-white hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth disabled:cursor-wait disabled:opacity-60"
        >
          {isSavingProfile ? "Menyimpan…" : "Simpan profil"}
        </button>
      </form>

      <form onSubmit={handlePasswordSubmit} className="space-y-4 rounded-xl border border-prana-sand bg-white p-4 sm:p-5">
        <h3 className="text-base font-semibold text-prana-espresso">Ganti password</h3>
        {passwordError && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {passwordError}
          </p>
        )}
        <div>
          <label htmlFor="current-password" className="mb-1 block text-sm font-medium text-prana-espresso">
            Password saat ini
          </label>
          <input
            id="current-password"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <div>
          <label htmlFor="new-password" className="mb-1 block text-sm font-medium text-prana-espresso">
            Password baru
          </label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1 block text-sm font-medium text-prana-espresso">
            Konfirmasi password baru
          </label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
          />
        </div>
        <button
          type="submit"
          disabled={isSavingPassword}
          className="min-h-11 rounded-lg border border-prana-sand bg-white px-4 text-sm font-semibold text-prana-earth hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth disabled:cursor-wait disabled:opacity-60"
        >
          {isSavingPassword ? "Mengubah…" : "Ganti password"}
        </button>
      </form>

      {onLogout && (
        <button
          type="button"
          onClick={onLogout}
          disabled={isLoggingOut}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E8CEB7] bg-[#F3E5D8]/70 px-4 text-sm font-semibold text-[#7A593E] transition-colors hover:bg-[#F3E5D8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#476B58] disabled:cursor-wait disabled:opacity-60"
        >
          {isLoggingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="h-4 w-4" aria-hidden="true" />
          )}
          {isLoggingOut ? "Sedang keluar…" : "Keluar dari akun Tutor"}
        </button>
      )}
    </div>
  );
};
