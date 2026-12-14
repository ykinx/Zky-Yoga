"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useYoga } from "@/context/YogaContext";
import AuthShell from "@/components/common/AuthShell";
import GoogleAuthAction from "@/components/common/GoogleAuthAction";
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  X,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isAuthLoading } = useYoga();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [notice, setNotice] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetNotice, setResetNotice] = useState("");
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const forgotDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthenticated, isAuthLoading, router]);

  useEffect(() => {
    if (!isForgotOpen) return;
    const dialog = forgotDialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [isForgotOpen]);

  const handleLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");

    startTransition(async () => {
      try {
        const { signIn } = await import("@/lib/firebase-auth-client");
        const result = await signIn(email, password, rememberMe);

        if (!result.success || !result.role) {
          setNotice(result.error ?? "Login gagal. Periksa email dan password Anda.");
          return;
        }

        login(result.role, result.profileId, result.member, result.tutor);
        router.replace("/");
      } catch (error) {
        console.error("Firebase login is unavailable:", error);
        setNotice("Layanan login belum tersedia. Periksa konfigurasi Firebase dan koneksi Anda.");
      }
    });
  };

  const openPasswordReset = () => {
    setResetEmail(email);
    setResetNotice("");
    setIsForgotOpen(true);
  };

  const handlePasswordReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setResetNotice("");
    setIsResettingPassword(true);

    try {
      const { requestPasswordReset } = await import("@/lib/firebase-auth-client");
      await requestPasswordReset(resetEmail);
      setResetNotice("Jika akun dengan email tersebut tersedia, tautan reset akan segera dikirim. Periksa juga folder spam.");
    } catch (error) {
      console.error("Firebase password reset is unavailable:", error);
      setResetNotice("Tautan reset belum dapat dikirim. Periksa email dan koneksi Anda, lalu coba lagi.");
    } finally {
      setIsResettingPassword(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-prana-offwhite">
        <div className="flex items-center gap-2 text-sm text-prana-brown">
          <Loader2 className="h-5 w-5 animate-spin text-prana-earth" />
          Memeriksa sesi...
        </div>
      </div>
    );
  }

  return (
    <AuthShell mode="login">
      <section aria-labelledby="login-title">
        <header className="mb-6 text-center">
          <h1 id="login-title" className="font-heading text-2xl font-extrabold tracking-tight text-prana-espresso sm:text-3xl">
            Masuk ke akun
          </h1>
          <p className="mt-2 text-base leading-6 text-prana-brown">
            Gunakan email dan password akun studio Anda.
          </p>
        </header>

        <form onSubmit={handleLogin} className="space-y-6 sm:space-y-6">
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
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="min-h-14 w-full rounded-[18px] border border-prana-sand bg-white pl-11 pr-4 text-base text-prana-espresso outline-none transition-colors placeholder:text-prana-brown/70 focus:border-prana-teal focus:ring-2 focus:ring-prana-teal/20"
                placeholder="nama@email.com"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label htmlFor="password" className="block text-sm font-bold text-prana-espresso">
                Password
              </label>
              <button
                type="button"
                onClick={openPasswordReset}
                className="min-h-11 rounded-sm text-sm font-semibold text-prana-teal underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal"
              >
                Lupa password?
              </button>
            </div>
            <div className="relative">
              <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                enterKeyHint="done"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="min-h-14 w-full rounded-[18px] border border-prana-sand bg-white pl-11 pr-12 text-base text-prana-espresso outline-none transition-colors placeholder:text-prana-brown/70 focus:border-prana-teal focus:ring-2 focus:ring-prana-teal/20"
                placeholder="Masukkan password"
              />
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-prana-brown hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal"
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              >
                {showPassword ? <EyeOff aria-hidden="true" className="h-4 w-4" /> : <Eye aria-hidden="true" className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-base text-prana-brown">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              className="h-6 w-6 cursor-pointer rounded accent-prana-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal focus-visible:ring-offset-2"
            />
            <span>Ingat saya di perangkat ini</span>
          </label>

          {notice && (
            <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm leading-5 text-rose-950">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl bg-prana-earth px-4 text-base font-bold text-white transition-colors hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 sm:text-lg"
          >
            {isPending ? "Memverifikasi..." : "Masuk"}
            {isPending ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <ArrowRight aria-hidden="true" className="h-5 w-5" />}
          </button>
        </form>

        <GoogleAuthAction rememberMe={rememberMe} />

        <p className="mt-6 border-t border-prana-sand pt-6 text-center text-sm text-prana-brown">
          Belum punya akun?{" "}
          <Link href="/register" className="font-bold text-prana-earth underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal">
            Daftar sekarang
          </Link>
        </p>
      </section>

      {isForgotOpen && (
        <dialog
          ref={forgotDialogRef}
          {...({ closedby: "any" } as Record<string, string>)}
          aria-labelledby="reset-title"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setIsForgotOpen(false);
            }
          }}
          onCancel={(event) => {
            event.preventDefault();
            setIsForgotOpen(false);
          }}
          onClose={() => setIsForgotOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsForgotOpen(false);
          }}
          className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-[420px] overflow-y-auto rounded-t-2xl border border-prana-sand bg-prana-offwhite p-6 text-prana-espresso shadow-xl backdrop:bg-prana-espresso/50 max-sm:mb-0 max-sm:mt-auto sm:rounded-2xl"
        >
          <header className="mb-6 flex items-start justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-prana-cream text-prana-teal">
                  <KeyRound aria-hidden="true" className="h-5 w-5" />
                </span>
                <div>
                  <h2 id="reset-title" className="font-heading text-lg font-extrabold text-prana-espresso">
                    Reset password
                  </h2>
                  <p className="text-sm text-prana-brown">Tautan pemulihan akan dikirim ke email.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsForgotOpen(false)}
                aria-label="Tutup dialog reset password"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-prana-brown hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </header>

            <form onSubmit={handlePasswordReset} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className="mb-2 block text-sm font-bold text-prana-espresso">
                  Email akun
                </label>
                <div className="relative">
                  <Mail aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown" />
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    required
                    value={resetEmail}
                    onChange={(event) => setResetEmail(event.target.value)}
                    className="min-h-12 w-full rounded-xl border border-prana-sand bg-white pl-11 pr-4 text-base text-prana-espresso outline-none placeholder:text-prana-brown/70 focus:border-prana-teal focus:ring-2 focus:ring-prana-teal/20"
                    placeholder="nama@email.com"
                  />
                </div>
              </div>

              {resetNotice && (
                <p role="status" className="rounded-xl border border-prana-teal/30 bg-prana-teal/10 p-4 text-sm leading-5 text-prana-espresso">
                  {resetNotice}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsForgotOpen(false)}
                  className="min-h-12 rounded-xl border border-prana-sand bg-white px-4 text-sm font-bold text-prana-espresso hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isResettingPassword}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-prana-earth px-4 text-sm font-bold text-white hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                >
                  {isResettingPassword && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
                  {isResettingPassword ? "Mengirim..." : "Kirim tautan"}
                </button>
              </div>
            </form>
        </dialog>
      )}
    </AuthShell>
  );
}
