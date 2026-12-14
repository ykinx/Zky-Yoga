"use client";

import React, { useEffect, useRef, useState } from "react";
import { DailyClassSession } from "@/types/yoga";
import { useYoga } from "@/context/YogaContext";
import { X, AlertTriangle, Gift, ShieldAlert } from "lucide-react";

interface ClassCancellationModalProps {
  session: DailyClassSession;
  onClose: () => void;
}

export const ClassCancellationModal: React.FC<ClassCancellationModalProps> = ({
  session,
  onClose,
}) => {
  const { cancelSession } = useYoga();

  const [reason, setReason] = useState("");
  const [selectedPreset, setSelectedPreset] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const PRESET_REASONS = [
    "Instruktur berhalangan hadir mendadak / sakit",
    "Dinas pelatihan instruktur yoga ke luar kota",
    "Pemeliharaan / perbaikan fasilitas studio",
    "Cuaca ekstrem / banjir di sekitar area studio",
    "Hari libur khusus studio",
  ];

  const handlePresetClick = (preset: string) => {
    setSelectedPreset(preset);
    setReason(preset);
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCancelling || !reason.trim()) return;
    setIsCancelling(true);
    try {
      if (await cancelSession(session.id, reason.trim())) onClose();
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="cancel-session-title"
      onCancel={(e) => {
        if (isCancelling) e.preventDefault();
      }}
      onClose={onClose}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutsideDialog(e);
      }}
      onPointerUp={(e) => {
        if (!isCancelling && pressedOutsideRef.current && isOutsideDialog(e)) onClose();
        pressedOutsideRef.current = false;
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-prana-sand bg-prana-offwhite p-0 text-prana-espresso shadow-2xl backdrop:bg-prana-espresso/80 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col overflow-hidden rounded-3xl">
        {/* Header */}
        <div className="bg-rose-900 text-white p-6 relative">
          <button
            type="button"
            disabled={isCancelling}
            onClick={onClose}
            aria-label="Tutup modal pembatalan kelas"
            className="absolute top-5 right-5 p-2 rounded-full bg-prana-offwhite/10 hover:bg-prana-offwhite/20 text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2 text-rose-200 text-xs font-semibold uppercase tracking-wider mb-2">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            <span>Manajemen Pembatalan Kelas</span>
          </div>
          <h1 id="cancel-session-title" className="text-xl font-bold font-serif">
            Batalkan Sesi Kelas
          </h1>
          <p className="text-xs text-rose-200 mt-2">
            Sesi yang terdampak: <strong>{session.className}</strong> ({session.dayOfWeek},{" "}
            {session.timeRange} - Sesi {session.sessionType.toUpperCase()})
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleConfirmCancel} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
              Pilih Alasan Cepat
            </label>
            <div className="flex flex-wrap gap-2">
              {PRESET_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={isCancelling}
                  onClick={() => handlePresetClick(preset)}
                  className={`min-h-11 text-xs p-4 rounded-xl border text-left transition-colors disabled:opacity-60 ${
                    selectedPreset === preset
                      ? "bg-rose-50 border-rose-300 text-rose-800 font-medium"
                      : "bg-prana-cream border-prana-sand text-prana-brown hover:bg-prana-offwhite"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
              Catatan Alasan Pembatalan Lengkap <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="cancellation-reason"
              required
              maxLength={500}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan alasan pembatalan yang akan tercatat di sistem dan terlihat oleh member..."
              className="w-full text-base p-4 rounded-xl border border-prana-sand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 font-sans"
            />
          </div>

          {/* Automatic Compensation Calculation Transparency Banner */}
          <div className="bg-prana-cream rounded-2xl p-4 border border-amber-200 text-xs text-prana-espresso space-y-2">
            <div className="flex items-center gap-2 font-semibold text-prana-earth">
              <Gift className="w-4 h-4 text-amber-700" />
              <span>Perhitungan Hak Kompensasi Otomatis</span>
            </div>
            <p className="leading-relaxed">
              Sesuai kebijakan studio, ketika kelas dibatalkan oleh pihak studio/tutor:
            </p>
            <ul className="list-disc list-inside space-y-2 text-amber-950 font-medium">
              <li>
                Sistem otomatis memberikan <strong>+1 Kuota Kompensasi</strong> kepada seluruh{" "}
                <strong>member aktif</strong>.
              </li>
              <li>Masa berlaku kuota kompensasi disetel aktif selama <strong>60 hari</strong>.</li>
              <li>QR Code sesi ini akan otomatis ditutup dan dinonaktifkan.</li>
            </ul>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              autoFocus
              disabled={isCancelling}
              onClick={onClose}
              className="min-h-11 p-4 rounded-xl text-xs font-semibold text-prana-brown hover:bg-prana-offwhite transition-colors disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isCancelling}
              className="min-h-11 p-4 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-md flex items-center gap-2 disabled:opacity-60"
            >
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              {isCancelling ? "Membatalkan…" : "Konfirmasi Pembatalan & Berikan Kompensasi"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};
