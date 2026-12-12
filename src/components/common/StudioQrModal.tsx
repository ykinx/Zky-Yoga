"use client";

import React, { useState, useEffect } from "react";
import { DailyClassSession } from "@/types/yoga";
import { useYoga } from "@/context/YogaContext";
import { generateQRSvg } from "@/utils/qrcode";
import { X, Sparkles, Users, Clock, ShieldCheck, Power, RefreshCw } from "lucide-react";

interface StudioQrModalProps {
  session: DailyClassSession | null;
  onClose: () => void;
}

export const StudioQrModal: React.FC<StudioQrModalProps> = ({ session, onClose }) => {
  const { toggleSessionQr, regenerateSessionQr, attendanceRecords } = useYoga();
  const [currentTime, setCurrentTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!session) return null;

  const sessionAttendance = attendanceRecords.filter((a) => a.sessionId === session.id);
  const svgHtml = generateQRSvg(session.qrCodeToken, 280);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-prana-espresso/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative bg-prana-offwhite w-full max-w-lg rounded-3xl shadow-2xl border border-prana-sand overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-prana-earth text-white p-4 sm:p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-prana-offwhite/10 hover:bg-prana-offwhite/20 text-white transition-colors"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
          <div className="flex items-center gap-1.5 text-prana-sand text-[10px] sm:text-xs font-semibold uppercase tracking-wider mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Kios Resepsionis Studio</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-serif leading-tight">{session.className}</h2>
          <div className="flex flex-wrap items-center gap-2 sm:gap-4 mt-2 sm:mt-3 text-xs sm:text-sm text-prana-peach">
            <div className="flex items-center gap-1.5 bg-black/20 px-2.5 py-0.5 rounded-full">
              <Clock className="w-3.5 h-3.5 text-prana-gold" />
              <span>{session.dayOfWeek}, {session.timeRange}</span>
            </div>
            <div className="flex items-center gap-1.5 bg-black/20 px-2.5 py-0.5 rounded-full">
              <Users className="w-3.5 h-3.5 text-prana-gold" />
              <span>{sessionAttendance.length} / {session.maxCapacity} Hadir</span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 flex flex-col items-center bg-prana-cream/70">
          <div className="text-center mb-3">
            <div className="text-2xl sm:text-3xl font-mono font-bold text-prana-espresso tracking-wider">
              {currentTime}
            </div>
            <p className="text-[11px] sm:text-xs text-prana-brown mt-0.5">
              Arahkan kamera smartphone ke QR Code di bawah
            </p>
          </div>

          <div className="relative bg-prana-offwhite p-3 sm:p-5 rounded-2xl shadow-sm border border-prana-sand max-w-[240px] sm:max-w-[280px]">
            <div
              dangerouslySetInnerHTML={{ __html: svgHtml }}
              className={`transition-all [&>svg]:w-full [&>svg]:h-auto ${!session.qrCodeActive ? "grayscale opacity-30" : ""}`}
            />
            {!session.qrCodeActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-prana-espresso/60 rounded-2xl text-white text-center p-4">
                <span className="text-lg font-bold">Sesi QR Ditutup</span>
                <span className="text-xs text-prana-peach mt-1">
                  Aktifkan kembali melalui tombol kontrol di bawah.
                </span>
              </div>
            )}
          </div>

          <div className="mt-4 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-prana-peach text-prana-earth font-mono text-xs">
              <span>Token:</span>
              <strong className="tracking-wide text-prana-espresso">{session.qrCodeToken}</strong>
            </div>
            <p className="text-[11px] text-prana-brown mt-1">
              *QR Code pagi dan sore memiliki token unik berbeda untuk mencegah salah absensi.
            </p>
          </div>

          {/* Attendees preview */}
          {sessionAttendance.length > 0 && (
            <div className="mt-5 w-full bg-prana-offwhite rounded-xl p-3 border border-prana-sand">
              <div className="text-xs font-semibold text-prana-brown mb-2 flex items-center justify-between">
                <span>Peserta yang Baru Absen ({sessionAttendance.length}):</span>
                <span className="text-prana-earth font-normal">Real-time sync</span>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {sessionAttendance.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1 text-[11px] bg-prana-cream text-prana-earth px-2 py-0.5 rounded-full border border-prana-sand"
                  >
                    <ShieldCheck className="w-3 h-3 text-prana-earth" />
                    {att.memberName}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer controls for Admin/Tutor */}
        <div className="p-4 bg-prana-offwhite border-t border-prana-sand flex items-center justify-between gap-3">
          <button
            onClick={() => regenerateSessionQr(session.id)}
            className="flex items-center gap-1.5 text-xs font-medium text-prana-brown hover:text-prana-espresso bg-prana-offwhite hover:bg-prana-peach px-3 py-2 rounded-xl transition-colors"
            title="Ganti dengan token QR baru"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Regenerasi Token
          </button>

          <button
            onClick={() => toggleSessionQr(session.id)}
            className={`flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-xl transition-colors shadow-sm ${
              session.qrCodeActive
                ? "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                : "bg-prana-earth text-white hover:bg-prana-earth"
            }`}
          >
            <Power className="w-4 h-4" />
            {session.qrCodeActive ? "Tutup Sesi Absensi" : "Aktifkan QR Absensi"}
          </button>
        </div>
      </div>
    </div>
  );
};
