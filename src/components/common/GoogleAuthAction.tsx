"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useYoga } from "@/context/YogaContext";
import { Loader2 } from "lucide-react";

export default function GoogleAuthAction({
  rememberMe = true,
}: {
  rememberMe?: boolean;
}) {
  const router = useRouter();
  const { login } = useYoga();
  const [notice, setNotice] = useState("");
  const [isPending, setIsPending] = useState(false);

  const handleGoogleSignIn = async () => {
    setNotice("");
    setIsPending(true);

    try {
      const { signInWithGoogle } = await import("@/lib/firebase-auth-client");
      const result = await signInWithGoogle(rememberMe);

      if (!result.success || !result.role) {
        setNotice(result.error ?? "Login Google gagal. Silakan coba kembali.");
        return;
      }

      login(result.role, result.profileId, result.member, result.tutor);
      router.replace("/");
    } catch (error) {
      console.error("Google sign-in is unavailable:", error);
      setNotice("Login Google belum tersedia. Periksa konfigurasi Firebase dan koneksi Anda.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="mt-6">
      <div className="mb-6 flex items-center gap-4 text-xs font-medium text-prana-brown">
        <span aria-hidden="true" className="h-px flex-1 bg-prana-sand" />
        atau
        <span aria-hidden="true" className="h-px flex-1 bg-prana-sand" />
      </div>

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={isPending}
        className="flex min-h-[58px] w-full items-center justify-center gap-2 rounded-2xl border border-prana-sand bg-white px-4 text-base font-bold text-prana-espresso transition-colors hover:bg-prana-cream/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
      >
        {isPending ? (
          <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-prana-teal" />
        ) : (
          <span aria-hidden="true" className="font-heading text-xl font-extrabold text-[#4285F4]">
            G
          </span>
        )}
        {isPending ? "Menghubungkan ke Google..." : "Lanjutkan dengan Google"}
      </button>

      <p className="mt-2 text-center text-xs leading-5 text-prana-brown">
        Akun baru akan dibuat sebagai Member dengan username otomatis, lalu menunggu aktivasi Admin.
      </p>

      {notice && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm leading-5 text-rose-950">
          {notice}
        </p>
      )}
    </div>
  );
}
