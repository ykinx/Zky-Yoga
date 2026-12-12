import type { Metadata, Viewport } from "next";
import { YogaProvider } from "@/context/YogaContext";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#462E1F",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "PranaFlow Yoga Studio - Portal Manajemen & Member",
  description:
    "Aplikasi mobile-first studio yoga modern dengan manajemen member, kuota 10 kelas reguler per bulan, generate QR code absensi sesi pagi & sore, pemantauan kehadiran, dan perhitungan kompensasi otomatis.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PranaFlow Yoga",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-prana-offwhite font-sans text-prana-espresso antialiased selection:bg-prana-earth selection:text-prana-offwhite overscroll-none">
        <YogaProvider>{children}</YogaProvider>
      </body>
    </html>
  );
}
