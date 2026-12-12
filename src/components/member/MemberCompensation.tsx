"use client";

import React from "react";
import { useYoga } from "@/context/YogaContext";
import { Calendar, Clock } from "lucide-react";

export const MemberCompensation: React.FC = () => {
  const { currentMember, compensationRecords } = useYoga();

  if (!currentMember) return null;

  const myCompRecords = compensationRecords.filter((c) => c.memberId === currentMember.id);
  const activeCompRecords = myCompRecords.filter((c) => c.status === "available");
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 border-b border-prana-sand pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-prana-espresso">Kuota kompensasi</h2>
          <p className="mt-1 text-sm text-prana-brown">
            Kuota pengganti dari kelas yang dibatalkan, berlaku selama 60 hari.
          </p>
        </div>
        <p className="text-sm text-prana-brown">
          <strong className="text-2xl font-semibold tabular-nums text-prana-earth">
            {currentMember.compensationQuota}
          </strong>{" "}
          tersedia
        </p>
      </header>

      {/* Explanation on How Compensation Works */}
      <div className="rounded-lg bg-prana-cream p-4 text-sm leading-5 text-prana-espresso">
        Kuota kompensasi digunakan otomatis setelah kuota reguler habis saat Anda melakukan absensi.
      </div>

      {/* List of Compensation Records */}
      <section className="space-y-4 rounded-xl border border-prana-sand bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 border-b border-prana-sand pb-3">
          <div>
            <h3 className="text-base font-semibold text-prana-espresso">Riwayat kompensasi</h3>
            <p className="mt-1 text-sm text-prana-brown">
              Daftar asal-usul kompensasi dan masa berlaku kuota.
            </p>
          </div>
          <span className="shrink-0 text-sm font-medium text-prana-earth">
            {activeCompRecords.length} tersedia
          </span>
        </div>

        {myCompRecords.length === 0 ? (
          <div className="py-8 text-sm text-prana-brown">
            Belum ada catatan kuota kompensasi untuk akun Anda.
          </div>
        ) : (
          <div className="divide-y divide-prana-sand">
            {myCompRecords.map((comp) => {
              const isAvailable = comp.status === "available";
              const statusLabel =
                comp.status === "available"
                  ? "Tersedia"
                  : comp.status === "used"
                    ? "Sudah digunakan"
                    : comp.status === "adjusted"
                      ? "Disesuaikan admin"
                      : "Kedaluwarsa";

              return (
                <article key={comp.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:justify-between">
                  <div className={isAvailable ? "" : "opacity-70"}>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-prana-espresso">{comp.className}</h4>
                      <span className="rounded-md bg-prana-cream px-2 py-1 text-xs font-medium text-prana-earth">
                        +{comp.quotaGranted} · {statusLabel}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-prana-brown">
                      Alasan: {comp.sourceReason}
                    </p>
                    {comp.adjustmentReason && (
                      <p className="mt-1 text-sm text-prana-brown">
                        Penyesuaian: {comp.adjustmentReason}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-prana-brown sm:shrink-0 sm:flex-col sm:gap-1">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4" aria-hidden="true" />
                      Diterbitkan {comp.grantedDate}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      Berlaku sampai {comp.validUntil}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
