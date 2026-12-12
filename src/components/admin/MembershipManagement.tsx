"use client";

import React, { useState } from "react";
import { useYoga } from "@/context/YogaContext";
import { Member } from "@/types/yoga";
import {
  Calendar,
  Sparkles,
  RotateCcw,
  Plus,
  Minus,
  CheckCircle,
  AlertTriangle,
  Gift,
  HelpCircle,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export const MembershipManagement: React.FC = () => {
  const {
    members,
    renewMembership,
    adjustMemberQuota,
    compensationRecords,
    showToast,
  } = useYoga();

  const [selectedMemberForAdjust, setSelectedMemberForAdjust] = useState<Member | null>(null);
  const [regularDelta, setRegularDelta] = useState(0);
  const [compDelta, setCompDelta] = useState(0);
  const [adjustReason, setAdjustReason] = useState("");
  const [isSavingAdjustment, setIsSavingAdjustment] = useState(false);

  const activeMembers = members.filter((m) => m.status === "active");
  const expiredMembers = members.filter((m) => m.status === "expired");

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberForAdjust) return;
    if (!adjustReason.trim()) {
      showToast("Masukkan alasan penyesuaian kuota.", "error");
      return;
    }
    if (regularDelta === 0 && compDelta === 0) {
      showToast("Masukkan perubahan untuk minimal satu jenis kuota.", "error");
      return;
    }

    if (isSavingAdjustment) return;
    setIsSavingAdjustment(true);
    let saved = false;
    try {
      saved = await adjustMemberQuota(
        selectedMemberForAdjust.id,
        regularDelta,
        compDelta,
        adjustReason.trim()
      );
    } finally {
      setIsSavingAdjustment(false);
    }
    if (!saved) return;

    setSelectedMemberForAdjust(null);
    setRegularDelta(0);
    setCompDelta(0);
    setAdjustReason("");
  };

  return (
    <div className="space-y-6">
      <header className="border-b border-prana-sand pb-4">
        <h2 className="text-xl font-semibold text-prana-espresso">Membership & kuota</h2>
        <p className="mt-1 max-w-3xl text-sm leading-5 text-prana-brown">
          Membership aktif mendapat 10 kuota reguler per bulan. Kuota kompensasi dari kelas yang
          dibatalkan berlaku selama 60 hari.
        </p>
      </header>

      {/* Grid: Membership Overview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Left 2 Cols: Member Membership List */}
        <section className="rounded-xl border border-prana-sand bg-white p-4 lg:col-span-2 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-prana-espresso">
                Kuota dan masa berlaku
              </h3>
              <p className="mt-1 text-sm text-prana-brown">
                Perpanjang masa berlaku, reset kuota 10/bulan, atau sesuaikan kuota kompensasi.
              </p>
            </div>
            <p className="shrink-0 text-sm font-medium text-prana-earth">
              {activeMembers.length} aktif
            </p>
          </div>

          <div className="space-y-3">
            {members.map((member) => {
              const isLow = member.regularQuota <= 2 && member.regularQuota > 0;
              const isExhausted = member.regularQuota === 0;

              return (
                <div
                  key={member.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    member.status === "active"
                      ? "bg-prana-offwhite border-prana-sand hover:border-prana-brown"
                      : "bg-prana-cream border-prana-sand opacity-70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src="/zky-yoga-member-default.png"
                      alt={member.name}
                      className="w-10 h-10 rounded-full object-cover border border-prana-sand"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-prana-espresso text-sm">{member.name}</h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            member.status === "active"
                              ? "bg-prana-sand text-prana-earth"
                              : member.status === "expired"
                              ? "bg-amber-100 text-prana-earth"
                              : "bg-prana-peach text-prana-earth"
                          }`}
                        >
                          {member.status}
                        </span>
                      </div>
                      <div className="text-xs text-prana-brown mt-0.5 flex items-center gap-3">
                        <span>
                          Berlaku s.d:{" "}
                          <strong className="text-prana-earth font-mono">
                            {member.membershipValidUntil}
                          </strong>
                        </span>
                        <span>
                          Total Sesi:{" "}
                          <strong className="text-prana-earth font-mono">
                            {member.totalAttended}x
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Quotas & Action Buttons */}
                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    {/* Quota badges */}
                    <div className="text-right">
                      <div className="flex items-center gap-2">
                        <div className="text-center">
                          <span className="text-[10px] uppercase font-semibold text-prana-brown/70 block">
                            Reguler
                          </span>
                          <span
                            className={`inline-block font-mono font-bold text-xs px-2 py-0.5 rounded-md ${
                              isExhausted
                                ? "bg-rose-100 text-rose-800"
                                : isLow
                                ? "bg-amber-100 text-prana-earth"
                                : "bg-prana-sand/60 text-prana-teal"
                            }`}
                          >
                            {member.regularQuota} / 10
                          </span>
                        </div>
                        <div className="text-center">
                          <span className="text-[10px] uppercase font-semibold text-prana-brown/70 block">
                            Kompensasi
                          </span>
                          <span
                            className={`inline-block font-mono font-bold text-xs px-2 py-0.5 rounded-md ${
                              member.compensationQuota > 0
                                ? "bg-amber-100 text-prana-espresso border border-amber-300"
                                : "text-prana-brown/70"
                            }`}
                          >
                            +{member.compensationQuota}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => renewMembership(member.id, 1)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-prana-cream text-prana-earth hover:bg-prana-sand border border-prana-sand transition-colors"
                        title="Perpanjang 1 Bulan & Reset 10 Kuota Reguler"
                      >
                        +1 Bln (10 Kuota)
                      </button>
                      <button
                        onClick={() => setSelectedMemberForAdjust(member)}
                        className="p-1.5 rounded-xl text-xs font-semibold bg-prana-offwhite hover:bg-prana-peach text-prana-earth transition-colors"
                        title="Atur Kuota Reguler / Kompensasi Secara Manual"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 1 Col: Kompensasi Kelas Breakdown & Guidelines */}
        <div className="space-y-6">
          <div className="bg-prana-offwhite rounded-3xl border border-prana-peach p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <Gift className="w-5 h-5 text-amber-600" />
              <h3 className="font-serif font-bold text-lg text-prana-espresso">
                Log Kompensasi Kelas
              </h3>
            </div>
            <p className="text-xs text-prana-brown mb-4">
              Daftar kompensasi dari pembatalan sesi dan penyesuaian kuota manual.
            </p>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {compensationRecords.map((comp) => (
                <div
                  key={comp.id}
                  className="p-3 rounded-2xl bg-prana-cream border border-prana-sand text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-prana-espresso">{comp.className}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        comp.status === "available"
                          ? "bg-prana-sand text-prana-earth"
                          : "bg-prana-peach text-prana-brown"
                      }`}
                    >
                      +{comp.quotaGranted}{" "}
                      {comp.status === "available"
                        ? "Aktif"
                        : comp.status === "used"
                          ? "Sudah Dipakai"
                          : comp.status === "adjusted"
                            ? "Disesuaikan"
                            : "Kedaluwarsa"}
                    </span>
                  </div>
                  <p className="text-[11px] text-prana-brown">{comp.sourceReason}</p>
                  {comp.adjustmentReason && (
                    <p className="text-[11px] text-prana-brown">
                      Alasan penyesuaian: {comp.adjustmentReason}
                    </p>
                  )}
                  <div className="text-[10px] text-prana-brown/70 flex items-center justify-between pt-1 border-t border-prana-sand">
                    <span>Diberikan: {comp.grantedDate}</span>
                    <span>Berlaku s.d: {comp.validUntil}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: Penyesuaian Kuota Manual */}
      {selectedMemberForAdjust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-prana-espresso/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-prana-offwhite w-full max-w-md rounded-3xl shadow-2xl border border-prana-sand p-6">
            <h3 className="text-lg font-bold font-serif text-prana-espresso">
              Penyesuaian Kuota Manual
            </h3>
            <p className="text-xs text-prana-brown mt-1">
              Member: <strong>{selectedMemberForAdjust.name}</strong>
            </p>

            <form onSubmit={handleAdjustSubmit} className="mt-4 space-y-4 text-xs">
              <div>
                <label htmlFor="regular-quota-delta" className="block font-semibold text-prana-earth mb-1">
                  Tambah / Kurangi Kuota Reguler (Saat ini: {selectedMemberForAdjust.regularQuota})
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="regular-quota-delta"
                    type="number"
                    min={-100}
                    max={100}
                    step={1}
                    value={regularDelta}
                    onChange={(e) => setRegularDelta(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-prana-sand font-mono text-center font-bold text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                  />
                  <span className="text-prana-brown text-[11px] shrink-0">
                    Sisa Baru:{" "}
                    <strong>
                      {Math.max(0, selectedMemberForAdjust.regularQuota + regularDelta)}
                    </strong>
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="compensation-quota-delta" className="block font-semibold text-prana-earth mb-1">
                  Tambah / Kurangi Kuota Kompensasi (Saat ini:{" "}
                  {selectedMemberForAdjust.compensationQuota})
                </label>
                <div className="flex items-center gap-3">
                  <input
                    id="compensation-quota-delta"
                    type="number"
                    min={-100}
                    max={100}
                    step={1}
                    value={compDelta}
                    onChange={(e) => setCompDelta(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl border border-prana-sand font-mono text-center font-bold text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                  />
                  <span className="text-prana-brown text-[11px] shrink-0">
                    Sisa Baru:{" "}
                    <strong>
                      {Math.max(0, selectedMemberForAdjust.compensationQuota + compDelta)}
                    </strong>
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="quota-adjustment-reason" className="block font-semibold text-prana-earth mb-1">
                  Alasan Penyesuaian
                </label>
                <input
                  id="quota-adjustment-reason"
                  type="text"
                  required
                  maxLength={500}
                  placeholder="e.g. Kompensasi khusus kehadiran, promo bonus, dll"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-prana-sand text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSavingAdjustment}
                  onClick={() => setSelectedMemberForAdjust(null)}
                  className="min-h-11 px-4 py-2 text-prana-brown hover:bg-prana-offwhite rounded-xl font-semibold disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAdjustment}
                  className="min-h-11 px-5 py-2 text-white bg-prana-earth hover:bg-prana-earth rounded-xl font-bold shadow-md disabled:opacity-60"
                >
                  {isSavingAdjustment ? "Menyimpan…" : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
