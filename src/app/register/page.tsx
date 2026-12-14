"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import AuthShell from "@/components/common/AuthShell";
import GoogleAuthAction from "@/components/common/GoogleAuthAction";
import {
  AtSign,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";

interface RegisteredAccount {
  name: string;
  username: string;
  email: string;
}

const fieldClass =
  "min-h-14 w-full rounded-[18px] border border-prana-sand bg-white pl-11 pr-4 text-base text-prana-espresso outline-none transition-colors placeholder:text-prana-brown/70 focus:border-prana-teal focus:ring-2 focus:ring-prana-teal/20";

export default function RegisterPage() {
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [username, setUsername] = useState("");
  const [registeredAccount, setRegisteredAccount] = useState<RegisteredAccount | null>(null);

  const strengthScore = !password
    ? 0
    : password.length < 8
      ? 1
      : Math.min(
          4,
          Number(/[a-z]/.test(password) && /[A-Z]/.test(password)) +
            1 +
            Number(/\d/.test(password)) +
            Number(/[^A-Za-z0-9]/.test(password) || password.length >= 12)
        );
  const strength = [
    { label: "Belum diisi", color: "bg-prana-sand", text: "text-prana-brown" },
    { label: "Lemah", color: "bg-rose-600", text: "text-rose-700" },
    { label: "Cukup", color: "bg-amber-600", text: "text-amber-700" },
    { label: "Kuat", color: "bg-prana-teal", text: "text-prana-teal" },
    { label: "Sangat kuat", color: "bg-prana-earth", text: "text-prana-earth" },
  ][strengthScore];

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    setRegisteredAccount(null);

    if (password !== confirmPassword) {
      setNotice("Konfirmasi password tidak sama.");
      return;
    }

    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          username: formData.get("username"),
          email,
          password,
        }),
      });
      const result = (await response.json()) as { error?: string };

      if (!response.ok) {
        setNotice(result.error ?? "Pendaftaran gagal. Silakan coba kembali.");
        return;
      }

      setRegisteredAccount({ name, username, email });
      setPassword("");
      setConfirmPassword("");
    } catch {
      setNotice("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell mode="register">
      {registeredAccount ? (
        <section aria-labelledby="registration-success" className="space-y-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-prana-teal/10 text-prana-teal">
            <CheckCircle2 aria-hidden="true" className="h-8 w-8" />
          </div>
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-prana-cream p-4 text-xs font-bold text-prana-earth">
              <Check aria-hidden="true" className="h-3.5 w-3.5" />
              Menunggu aktivasi Admin
            </p>
            <h1 id="registration-success" className="font-heading text-2xl font-extrabold tracking-tight text-prana-espresso sm:text-3xl">
              Pendaftaran berhasil
            </h1>
            <p className="mt-2 text-sm leading-6 text-prana-brown">
              Halo {registeredAccount.name}, akun Member Anda sudah terdaftar.
            </p>
          </div>

          <dl className="divide-y divide-prana-sand rounded-xl border border-prana-sand bg-white px-4">
            <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm">
              <dt className="text-prana-brown">Username</dt>
              <dd className="font-bold text-prana-espresso">@{registeredAccount.username}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm">
              <dt className="text-prana-brown">Email terdaftar</dt>
              <dd className="break-all font-bold text-prana-espresso">{registeredAccount.email}</dd>
            </div>
            <div className="py-4 text-sm leading-6 text-prana-brown">
              Membership dan kuota kelas akan diaktifkan oleh Admin studio. Setelah itu,
              Anda dapat masuk ke portal Member.
            </div>
          </dl>

          <Link
            href="/login"
            className="flex min-h-12 w-full items-center justify-center rounded-xl bg-prana-earth px-4 text-base font-bold text-white transition-colors hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal focus-visible:ring-offset-2"
          >
            Lanjut ke halaman masuk
          </Link>
        </section>
      ) : (
        <section aria-labelledby="register-title">
          <header className="mb-6 text-center">
            <h1 id="register-title" className="font-heading text-2xl font-extrabold tracking-tight text-prana-espresso sm:text-3xl">
              Buat akun Member
            </h1>
            <p className="mt-2 text-sm leading-6 text-prana-brown">
              Daftar untuk mengakses portal ZKY Yoga Studio.
            </p>
          </header>

          <div className="mb-6 flex items-start gap-2 rounded-xl border border-prana-sand bg-prana-cream/70 p-4">
            <Info aria-hidden="true" className="mt-2 h-4 w-4 shrink-0 text-prana-teal" />
            <p className="text-sm leading-5 text-prana-espresso">
              Pendaftaran tersedia untuk Member. Membership dan kuota akan diaktifkan oleh Admin.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label htmlFor="name" className="mb-2 block text-sm font-bold text-prana-espresso">
                Nama lengkap
              </label>
              <div className="relative">
                <UserRound aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown" />
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  required
                  className={fieldClass}
                  placeholder="Nama lengkap"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label htmlFor="username" className="block text-sm font-bold text-prana-espresso">
                  Username
                </label>
                <span className="max-w-[55%] truncate rounded-full border border-prana-teal/20 bg-prana-teal/5 p-2 text-xs font-semibold text-prana-teal">
                  @{username || "username"}
                </span>
              </div>
              <div className="relative">
                <AtSign aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown" />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  minLength={3}
                  maxLength={30}
                  pattern="[a-zA-Z0-9._-]{3,30}"
                  title="Gunakan 3-30 karakter: huruf, angka, titik, garis bawah, atau tanda hubung."
                  required
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className={fieldClass}
                  placeholder="Buat username"
                />
              </div>
              <p className="mt-2 text-xs leading-5 text-prana-brown">
                3-30 karakter: huruf, angka, titik, garis bawah, atau tanda hubung.
              </p>
            </div>

            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-bold text-prana-espresso">
                Email
              </label>
              <div className="relative">
                <Mail aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  required
                  className={fieldClass}
                  placeholder="nama@email.com"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-bold text-prana-espresso">
                Password
              </label>
              <div className="relative">
                <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={`${fieldClass} pr-12`}
                  placeholder="Minimal 8 karakter"
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-prana-brown hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal"
                >
                  {showPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-2 space-y-2" aria-live="polite">
                <div
                  role="meter"
                  aria-label="Kekuatan password"
                  aria-valuemin={0}
                  aria-valuemax={4}
                  aria-valuenow={strengthScore}
                  className="grid grid-cols-4 gap-2"
                >
                  {[0, 1, 2, 3].map((segment) => (
                    <span
                      key={segment}
                      className={`h-1.5 rounded-full ${
                        segment < strengthScore ? strength.color : "bg-prana-sand"
                      }`}
                    />
                  ))}
                </div>
                <p className="flex justify-between gap-2 text-xs">
                  <span className="text-prana-brown">Gunakan minimal 8 karakter.</span>
                  <span className={`shrink-0 font-bold ${strength.text}`}>{strength.label}</span>
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="mb-2 block text-sm font-bold text-prana-espresso">
                Konfirmasi password
              </label>
              <div className="relative">
                <ShieldCheck aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown" />
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className={`${fieldClass} pr-12`}
                  placeholder="Ulangi password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                  aria-label={showConfirmPassword ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
                  className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-prana-brown hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal"
                >
                  {showConfirmPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
                </button>
              </div>
              {confirmPassword && password === confirmPassword && (
                <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-prana-teal">
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  Password cocok
                </p>
              )}
            </div>

            {notice && (
              <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm leading-5 text-rose-950">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-prana-earth px-4 text-base font-bold text-white transition-colors hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
            >
              {isSubmitting && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
              {isSubmitting ? "Mendaftarkan akun..." : "Buat akun"}
            </button>
          </form>

          <GoogleAuthAction />

          <p className="mt-6 border-t border-prana-sand pt-6 text-center text-sm text-prana-brown">
            Sudah punya akun?{" "}
            <Link href="/login" className="font-bold text-prana-earth underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal">
              Masuk
            </Link>
          </p>
        </section>
      )}
    </AuthShell>
  );
}
