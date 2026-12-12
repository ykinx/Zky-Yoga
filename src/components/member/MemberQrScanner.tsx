"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useYoga } from "@/context/YogaContext";
import jsQR from "jsqr";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  QrCode,
  ShieldCheck,
  X,
} from "lucide-react";

interface MemberQrScannerProps {
  onSuccessCheckIn?: () => void;
}

export const MemberQrScanner: React.FC<MemberQrScannerProps> = ({ onSuccessCheckIn }) => {
  const { currentMember, checkInMemberByQr } = useYoga();
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualTokenInput, setManualTokenInput] = useState("");
  const [lastCheckInResult, setLastCheckInResult] = useState<{
    success: boolean;
    message: string;
    quotaUsed?: "reguler" | "kompensasi";
    remainingRegular?: number;
    remainingCompensation?: number;
  } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement>(null);
  const processingQrRef = useRef(false);

  const processToken = useCallback(async (token: string, fromCamera = false) => {
    if (!currentMember) return;

    try {
      const result = await checkInMemberByQr("", currentMember.id, token);
      setLastCheckInResult(result);
      if (result.success) {
        setManualTokenInput("");
        onSuccessCheckIn?.();
      }
    } catch (error: unknown) {
      setLastCheckInResult({
        success: false,
        message:
          error instanceof Error
            ? `Absensi gagal diproses: ${error.message}`
            : "Absensi gagal diproses.",
      });
    } finally {
      if (fromCamera) setCameraStream(null);
    }
  }, [checkInMemberByQr, currentMember, onSuccessCheckIn]);
  const processTokenRef = useRef(processToken);

  useEffect(() => {
    processTokenRef.current = processToken;
  }, [processToken]);

  useEffect(() => {
    if (!cameraStream) return;

    const video = videoRef.current;
    const canvas = scanCanvasRef.current;
    const context = canvas?.getContext("2d", { willReadFrequently: true });
    if (!video || !canvas || !context) {
      setCameraError("Tidak dapat memulai pemindai QR pada browser ini.");
      setCameraStream(null);
      return;
    }

    video.srcObject = cameraStream;
    processingQrRef.current = false;
    let animationFrame = 0;
    let lastScanAt = 0;

    const scanFrame = (timestamp: number) => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && timestamp - lastScanAt >= 200) {
        lastScanAt = timestamp;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const qrCode = jsQR(image.data, image.width, image.height);
        if (qrCode && !processingQrRef.current) {
          processingQrRef.current = true;
          void processTokenRef.current(qrCode.data, true);
          return;
        }
      }
      animationFrame = requestAnimationFrame(scanFrame);
    };

    animationFrame = requestAnimationFrame(scanFrame);
    return () => {
      cancelAnimationFrame(animationFrame);
      cameraStream.getTracks().forEach((track) => track.stop());
    };
  }, [cameraStream]);

  if (!currentMember) {
    return (
      <div className="rounded-2xl border border-prana-sand bg-prana-offwhite p-6 text-center">
        <p className="text-sm text-prana-brown">Profil member belum tersedia.</p>
      </div>
    );
  }

  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Kamera tidak didukung pada browser ini.");
      }
      setCameraStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }));
    } catch (error: unknown) {
      setCameraError(
        error instanceof Error
          ? error.message
          : "Tidak dapat mengakses kamera. Pastikan izin kamera telah diberikan."
      );
    }
  };

  const stopCamera = () => setCameraStream(null);

  const handleManualTokenSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const token = manualTokenInput.trim();
    if (!token) return;
    void processToken(token);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 sm:space-y-5">
      <header className="border-b border-prana-sand pb-4">
        <h2 className="text-xl font-semibold text-prana-espresso">Konfirmasi kehadiran</h2>
        <p className="mt-1 text-sm leading-5 text-prana-brown">
          Masukkan token yang tertera pada QR studio untuk memverifikasi absensi.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <span className="block text-sm text-prana-brown">Status membership</span>
            <strong
              className={`mt-1 block text-sm capitalize ${
                currentMember.status === "active" ? "text-prana-earth" : "text-rose-900"
              }`}
            >
              {currentMember.status}
            </strong>
          </div>
          <div>
            <span className="block text-sm text-prana-brown">Kuota reguler</span>
            <strong className="mt-1 block font-mono text-sm text-prana-earth">
              {currentMember.regularQuota} / 10
            </strong>
          </div>
          <div>
            <span className="block text-sm text-prana-brown">Kuota kompensasi</span>
            <strong className="mt-1 block font-mono text-sm text-prana-earth">
              +{currentMember.compensationQuota}
            </strong>
          </div>
          <div>
            <span className="block text-sm text-prana-brown">Member</span>
            <strong className="mt-1 block truncate text-sm text-prana-espresso">{currentMember.name}</strong>
          </div>
        </div>
      </header>

      {lastCheckInResult && (
        <section
          role="status"
          className={`rounded-2xl border p-4 ${
            lastCheckInResult.success
              ? "border-prana-brown bg-prana-cream text-prana-espresso"
              : "border-rose-300 bg-rose-50 text-rose-950"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {lastCheckInResult.success ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-prana-earth" />
              ) : (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
              )}
              <div>
                <h3 className="font-semibold">
                  {lastCheckInResult.success ? "Absensi berhasil" : "Absensi gagal"}
                </h3>
                <p className="mt-1 text-sm">{lastCheckInResult.message}</p>
                {lastCheckInResult.success && (
                  <p className="mt-2 text-xs">
                    Kuota {lastCheckInResult.quotaUsed} terpakai · Sisa reguler{" "}
                    {lastCheckInResult.remainingRegular} · Kompensasi{" "}
                    {lastCheckInResult.remainingCompensation}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastCheckInResult(null)}
              className="rounded-lg p-1 transition-colors hover:bg-black/10"
              aria-label="Tutup pesan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-prana-sand bg-white p-4">
          <h3 className="font-semibold text-prana-espresso">Kamera</h3>
          <p className="mt-1 text-sm leading-5 text-prana-brown">
            Arahkan kamera ke QR studio. Absensi akan diproses otomatis saat QR terbaca.
          </p>

          <div className="relative mt-3 aspect-square overflow-hidden rounded-xl bg-prana-espresso">
            {cameraStream ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                <canvas ref={scanCanvasRef} className="hidden" />
                <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-prana-gold/80" />
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center text-prana-sand">
                {cameraError ? (
                  <>
                    <AlertTriangle className="h-8 w-8 text-rose-400" />
                    <p className="text-xs">{cameraError}</p>
                  </>
                ) : (
                  <>
                    <Camera className="h-9 w-9 text-prana-brown/70" />
                    <p className="text-xs">Aktifkan kamera untuk melihat QR studio.</p>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={cameraStream ? stopCamera : startCamera}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-prana-earth py-3 text-sm font-semibold text-white transition-colors hover:bg-prana-espresso"
          >
            <Camera className="h-4 w-4" />
            {cameraStream ? "Tutup Kamera" : cameraError ? "Coba Kamera Lagi" : "Aktifkan Kamera"}
          </button>
        </section>

        <section className="rounded-xl border border-prana-sand bg-white p-4">
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-prana-cream text-prana-earth">
            <QrCode className="h-5 w-5" />
          </div>
          <h3 className="font-semibold text-prana-espresso">Masukkan Token QR</h3>
          <p className="mt-1 text-xs leading-5 text-prana-brown">
            Ketik token dari QR studio untuk mencatat kehadiran.
          </p>

          <form onSubmit={handleManualTokenSubmit} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="studio-qr-token"
                className="mb-1 block text-xs font-semibold text-prana-earth"
              >
                Token QR Studio
              </label>
              <input
                id="studio-qr-token"
                type="text"
                required
                placeholder="Masukkan token QR"
                value={manualTokenInput}
                onChange={(event) => setManualTokenInput(event.target.value)}
                className="w-full rounded-xl border border-prana-sand p-3 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-prana-brown"
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-prana-earth py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-prana-espresso"
            >
              <ShieldCheck className="h-4 w-4" />
              Verifikasi Absensi
            </button>
          </form>

          <div className="mt-5 space-y-2 rounded-xl bg-prana-cream p-3 text-xs text-prana-brown">
            <p className="font-semibold text-prana-espresso">Sistem akan memeriksa:</p>
            <p>• Status dan masa berlaku membership.</p>
            <p>• Absensi ganda pada sesi yang sama.</p>
            <p>• Kuota reguler atau kompensasi yang tersedia.</p>
          </div>
        </section>
      </div>
    </div>
  );
};
