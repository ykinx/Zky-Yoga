"use client";

import React, { useState } from "react";
import { DailyClassSession } from "@/types/yoga";
import { useYoga } from "@/context/YogaContext";
import { X, AlertTriangle, Gift, ShieldAlert, CheckCircle2 } from "lucide-react";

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-prana-espresso/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative bg-prana-offwhite w-full max-w-lg rounded-3xl shadow-2xl border border-prana-sand overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-rose-900 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-full bg-prana-offwhite/10 hover:bg-prana-offwhite/20 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 text-rose-200 text-xs font-semibold uppercase tracking-wider mb-1">
            <ShieldAlert className="w-4 h-4" />
            <span>Manajemen Pembatalan Kelas</span>
          </div>
          <h2 className="text-xl font-bold font-serif">Batalkan Sesi Kelas</h2>
          <p className="text-xs text-rose-200 mt-1">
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
                  className={`min-h-11 text-xs px-3 py-1.5 rounded-xl border text-left transition-colors disabled:opacity-60 ${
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
            <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-1">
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
              className="w-full text-base p-3 rounded-xl border border-prana-sand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 font-sans"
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
            <ul className="list-disc list-inside space-y-1 text-amber-950 font-medium">
              <li>
                Sistem otomatis memberikan <strong>+1 Kuota Kompensasi</strong> kepada seluruh{" "}
                <strong>member aktif</strong>.
              </li>
              <li>Masa berlaku kuota kompensasi disetel aktif selama <strong>60 hari</strong>.</li>
              <li>QR Code sesi ini akan otomatis ditutup dan dinonaktifkan.</li>
            </ul>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isCancelling}
              onClick={onClose}
              className="min-h-11 px-4 py-2.5 rounded-xl text-xs font-semibold text-prana-brown hover:bg-prana-offwhite transition-colors disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isCancelling}
              className="min-h-11 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-md flex items-center gap-1.5 disabled:opacity-60"
            >
              <AlertTriangle className="w-4 h-4" />
              {isCancelling ? "Membatalkan…" : "Konfirmasi Pembatalan & Berikan Kompensasi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
