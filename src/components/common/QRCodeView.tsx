"use client";

import React, { useMemo } from "react";
import { generateQRSvg } from "@/utils/qrcode";
import { Copy, Check, Maximize2, ShieldCheck, Lock } from "lucide-react";
import { useState } from "react";

interface QRCodeViewProps {
  token: string;
  className?: string;
  sessionTitle?: string;
  sessionType?: "pagi" | "sore";
  isActive?: boolean;
  onOpenFullscreen?: () => void;
  size?: number;
}

export const QRCodeView: React.FC<QRCodeViewProps> = ({
  token,
  className = "",
  sessionTitle,
  sessionType,
  isActive = true,
  onOpenFullscreen,
  size = 200,
}) => {
  const [copied, setCopied] = useState(false);

  const svgString = useMemo(() => {
    return generateQRSvg(token, size);
  }, [token, size]);

  const handleCopy = () => {
    navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex flex-col items-center bg-prana-offwhite p-5 rounded-2xl border border-prana-peach shadow-sm ${className}`}>
      {sessionTitle && (
        <div className="text-center mb-3">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                sessionType === "pagi"
                  ? "bg-amber-100 text-prana-earth border border-amber-200"
                  : "bg-indigo-100 text-indigo-800 border border-indigo-200"
              }`}
            >
              Sesi {sessionType || "Kelas"}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-medium flex items-center gap-1 ${
                isActive
                  ? "bg-prana-sand text-prana-earth border border-prana-sand"
                  : "bg-prana-offwhite text-prana-brown border border-prana-sand"
              }`}
            >
              {isActive ? (
                <>
                  <ShieldCheck className="w-3 h-3 text-prana-earth" /> Aktif
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3 text-prana-brown" /> Ditutup
                </>
              )}
            </span>
          </div>
          <h4 className="font-semibold text-prana-espresso text-sm">{sessionTitle}</h4>
        </div>
      )}

      {/* QR Code Container */}
      <div className="relative p-3 bg-prana-offwhite rounded-xl border border-prana-peach shadow-inner group">
        <div
          dangerouslySetInnerHTML={{ __html: svgString }}
          className={`transition-opacity ${!isActive ? "opacity-35 grayscale" : ""}`}
        />
        {!isActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-prana-offwhite/70 backdrop-blur-[1px] rounded-xl text-center p-2">
            <Lock className="w-8 h-8 text-prana-brown mb-1" />
            <span className="text-xs font-bold text-prana-earth">QR Sesi Ditutup</span>
            <span className="text-[10px] text-prana-brown">Buka absensi untuk mengaktifkan</span>
          </div>
        )}
      </div>

      {/* Token details and copy */}
      <div className="mt-3 w-full flex items-center justify-between gap-2 px-2 py-1.5 bg-prana-cream rounded-lg border border-prana-sand text-xs">
        <span className="font-mono text-prana-earth truncate font-medium">{token}</span>
        <button
          onClick={handleCopy}
          className="shrink-0 p-1 hover:bg-prana-peach rounded text-prana-brown transition-colors"
          title="Salin Token QR"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-prana-earth" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Actions */}
      {onOpenFullscreen && (
        <button
          onClick={onOpenFullscreen}
          className="mt-3 w-full flex items-center justify-center gap-1.5 text-xs font-medium text-prana-earth hover:text-prana-espresso bg-prana-cream hover:bg-prana-sand/80 py-2 rounded-xl transition-colors border border-prana-sand"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Tampilkan Layar Studio (Tablet/Layar)
        </button>
      )}
    </div>
  );
};
