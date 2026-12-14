"use client";

import React, { useState, useEffect, useRef } from "react";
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (session) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [session]);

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

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="studio-qr-dialog-title"
      onClose={onClose}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsideDialog(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutsideDialog(e)) onClose();
        pressedOutsideRef.current = false;
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-prana-sand bg-prana-offwhite p-0 text-prana-espresso shadow-2xl backdrop:bg-prana-espresso/80 backdrop:backdrop-blur-md"
    >
      <div className="flex flex-col overflow-hidden rounded-3xl">
        {/* Header */}
        <div className="bg-prana-earth text-white p-4 sm:p-6 relative">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Tutup modal QR studio"
            className="absolute top-4 right-4 p-2 rounded-full bg-prana-offwhite/10 hover:bg-prana-offwhite/20 text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2 text-prana-sand text-[10px] sm:text-xs font-semibold uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kios Resepsionis Studio</span>
          </div>
          <h1 id="studio-qr-dialog-title" className="text-xl sm:text-2xl font-bold font-serif leading-tight">
            {session.className}
          </h1>
          <div className="flex flex-wrap items-center gap-2 sm:gap-4 mt-2 sm:mt-2 text-xs sm:text-sm text-prana-peach">
            <div className="flex items-center gap-2 bg-black/20 p-2 rounded-full">
              <Clock className="w-3.5 h-3.5 text-prana-gold" />
              <span>{session.dayOfWeek}, {session.timeRange}</span>
            </div>
            <div className="flex items-center gap-2 bg-black/20 p-2 rounded-full">
              <Users className="w-3.5 h-3.5 text-prana-gold" />
              <span>{sessionAttendance.length} / {session.maxCapacity} Hadir</span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 flex flex-col items-center bg-prana-cream/70">
          <div className="text-center mb-2">
            <div className="text-2xl sm:text-3xl font-mono font-bold text-prana-espresso tracking-wider">
              {currentTime}
            </div>
            <p className="text-[11px] sm:text-xs text-prana-brown mt-2">
              Arahkan kamera smartphone ke QR Code di bawah
            </p>
          </div>

          <div className="relative bg-prana-offwhite p-4 sm:p-6 rounded-2xl shadow-sm border border-prana-sand max-w-[240px] sm:max-w-[280px]">
            <div
              dangerouslySetInnerHTML={{ __html: svgHtml }}
              className={`transition-all [&>svg]:w-full [&>svg]:h-auto ${!session.qrCodeActive ? "grayscale opacity-30" : ""}`}
            />
            {!session.qrCodeActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-prana-espresso/60 rounded-2xl text-white text-center p-4">
                <span className="text-lg font-bold">Sesi QR Ditutup</span>
                <span className="text-xs text-prana-peach mt-2">
                  Aktifkan kembali melalui tombol kontrol di bawah.
                </span>
              </div>
            )}
          </div>

          <div className="mt-4 text-center">
            <div className="inline-flex items-center gap-2 p-4 rounded-full bg-prana-peach text-prana-earth font-mono text-xs">
              <span>Token:</span>
              <strong className="tracking-wide text-prana-espresso">{session.qrCodeToken}</strong>
            </div>
            <p className="text-[11px] text-prana-brown mt-2">
              *QR Code pagi dan sore memiliki token unik berbeda untuk mencegah salah absensi.
            </p>
          </div>

          {/* Attendees preview */}
          {sessionAttendance.length > 0 && (
            <div className="mt-6 w-full bg-prana-offwhite rounded-xl p-4 border border-prana-sand">
              <div className="text-xs font-semibold text-prana-brown mb-2 flex items-center justify-between">
                <span>Peserta yang Baru Absen ({sessionAttendance.length}):</span>
                <span className="text-prana-earth font-normal">Real-time sync</span>
              </div>
              <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto">
                {sessionAttendance.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-2 text-[11px] bg-prana-cream text-prana-earth p-2 rounded-full border border-prana-sand"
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
        <div className="p-4 bg-prana-offwhite border-t border-prana-sand flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => regenerateSessionQr(session.id)}
            className="flex items-center gap-2 text-xs font-medium text-prana-brown hover:text-prana-espresso bg-prana-offwhite hover:bg-prana-peach p-4 rounded-xl transition-colors"
            title="Ganti dengan token QR baru"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Regenerasi Token
          </button>

          <button
            type="button"
            onClick={() => toggleSessionQr(session.id)}
            className={`flex items-center gap-2 text-xs font-semibold p-4 rounded-xl transition-colors shadow-sm ${
              session.qrCodeActive
                ? "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                : "bg-prana-earth text-white hover:bg-prana-earth"
            }`}
          >
            <Power className="w-4 h-4" aria-hidden="true" />
            {session.qrCodeActive ? "Tutup Sesi Absensi" : "Aktifkan QR Absensi"}
          </button>
        </div>
      </div>
    </dialog>
  );
};
