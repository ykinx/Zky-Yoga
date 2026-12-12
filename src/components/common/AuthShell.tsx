import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  CalendarDays,
  HeartHandshake,
  LogIn,
  QrCode,
  UserRoundPlus,
} from "lucide-react";

type AuthMode = "login" | "register";

const authLinks = [
  { href: "/login", label: "Masuk", mode: "login", icon: LogIn },
  { href: "/register", label: "Daftar Member", mode: "register", icon: UserRoundPlus },
] as const;

const studioFeatures = [
  { icon: CalendarDays, label: "Jadwal kelas studio" },
  { icon: QrCode, label: "Absensi kelas praktis" },
  { icon: HeartHandshake, label: "Membership terpantau" },
];

export default function AuthShell({
  children,
  mode,
}: {
  children: ReactNode;
  mode: AuthMode;
}) {
  return (
    <main className="min-h-screen bg-prana-offwhite font-auth text-prana-espresso lg:flex">
      <aside className="relative hidden min-h-screen w-[46%] flex-col overflow-hidden bg-prana-cream px-12 py-10 lg:flex xl:px-16">
        <div className="absolute inset-y-0 right-0 w-2 bg-prana-earth/10" />
        <Link href="/login" className="relative flex w-fit items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal">
          <Image
            src="/zky-yoga-logo.png"
            alt=""
            width={52}
            height={52}
            className="h-[52px] w-[52px] rounded-full object-cover"
          />
          <span>
            <span className="block font-heading text-lg font-extrabold tracking-tight text-prana-espresso">
              ZKY Yoga Studio
            </span>
            <span className="block text-xs text-prana-brown">Ruang untuk bertumbuh</span>
          </span>
        </Link>

        <div className="relative my-auto max-w-xl py-16">
          <p className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-prana-teal">
            Temukan ritme Anda
          </p>
          <h1 className="font-display text-6xl font-semibold leading-[0.98] tracking-tight text-prana-earth xl:text-7xl">
            Bergerak dengan lebih sadar.
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-prana-brown">
            Kelola kelas dan keanggotaan studio dalam satu ruang yang terasa lebih
            tenang.
          </p>

          <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-4">
            {studioFeatures.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2 text-sm font-medium text-prana-espresso">
                <Icon aria-hidden="true" className="h-4 w-4 text-prana-teal" />
                {label}
              </li>
            ))}
          </ul>

          <div className="mt-14 border-l-2 border-prana-gold pl-5">
            <p className="font-display text-3xl leading-tight text-prana-earth">
              “Ambil jeda. Hadir untuk diri sendiri.”
            </p>
            <p className="mt-3 text-xs font-semibold tracking-wide text-prana-brown">
              ZKY YOGA STUDIO
            </p>
          </div>
        </div>

        <p className="relative text-xs text-prana-brown">
          Gerakan kecil, perubahan yang berarti.
        </p>
      </aside>

      <section className="flex min-h-screen flex-1 items-start justify-center px-4 py-6 sm:px-8 sm:py-10 lg:items-center lg:px-12 lg:py-12">
        <div className="w-full max-w-[660px]">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <Image
              src="/zky-yoga-logo.png"
              alt=""
              width={44}
              height={44}
              className="h-11 w-11 rounded-full object-cover"
            />
            <div>
              <p className="font-heading text-base font-extrabold text-prana-espresso">
                ZKY Yoga Studio
              </p>
              <p className="text-xs text-prana-brown">Ruang untuk bertumbuh</p>
            </div>
          </div>

          <nav
            aria-label="Navigasi autentikasi"
            className="mb-7 grid grid-cols-2 rounded-xl border border-prana-sand bg-prana-cream/70 p-1"
          >
            {authLinks.map(({ href, label, mode: linkMode, icon: Icon }) => {
              const isActive = mode === linkMode;
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-teal ${
                    isActive
                      ? "bg-white font-bold text-prana-espresso shadow-sm"
                      : "font-semibold text-prana-brown hover:text-prana-earth"
                  }`}
                >
                  <Icon aria-hidden="true" className="h-4 w-4 text-prana-teal" />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="rounded-[32px] border border-prana-sand/80 bg-white/70 p-6 shadow-[0_12px_36px_rgba(70,46,31,0.04)] sm:rounded-[36px] sm:p-10 lg:p-12">
            {children}
          </div>

          <p className="mt-7 text-center text-xs leading-5 text-prana-brown">
            Butuh bantuan aktivasi akun? Hubungi Admin studio.
          </p>
        </div>
      </section>
    </main>
  );
}
