"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useYoga } from "@/context/YogaContext";
import { fetchMembershipRecords, recordAdminPayment } from "@/lib/firebase-auth-client";
import { getStudioDate } from "@/lib/studio-date";
import type { MembershipHistoryRecord, PaymentRecord } from "@/types/yoga";
import { MembershipActivityList } from "@/components/common/MembershipActivityList";

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

export const PaymentManagement: React.FC = () => {
  const { members, showToast } = useYoga();
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentRecord["paymentMethod"]>("cash");
  const [paymentDate, setPaymentDate] = useState(getStudioDate());
  const [notes, setNotes] = useState("");
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [history, setHistory] = useState<MembershipHistoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    void fetchMembershipRecords(selectedMemberId || undefined)
      .then((records) => {
        if (!active) return;
        setPayments(records.payments);
        setHistory(records.history);
        setTruncated(records.truncated);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        console.error("Could not load payment records:", loadError);
        setError(loadError instanceof Error ? loadError.message : "Riwayat transaksi gagal dimuat.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedMemberId]);

  const selectedMember = members.find((member) => member.id === selectedMemberId);
  const totalCollected = useMemo(
    () => payments.reduce((total, payment) => total + payment.amount, 0),
    [payments]
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedMember || isSaving) return;
    const parsedAmount = Number(amount);
    if (!Number.isSafeInteger(parsedAmount) || parsedAmount <= 0) {
      setError("Masukkan jumlah pembayaran dalam rupiah yang valid.");
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      const saved = await recordAdminPayment({
        memberId: selectedMember.id,
        amount: parsedAmount,
        paymentMethod,
        paymentDate,
        notes: notes.trim(),
        monthsAdded: 0,
      });
      setPayments((current) => [saved.payment, ...current]);
      setHistory((current) => [saved.history, ...current]);
      setAmount("");
      setNotes("");
      showToast("Pembayaran berhasil dicatat.", "success");
    } catch (saveError: unknown) {
      console.error("Could not record member payment:", saveError);
      setError(saveError instanceof Error ? saveError.message : "Pembayaran gagal dicatat.");
    } finally {
      setIsSaving(false);
    }
  };

  const filteredHistory = selectedMemberId
    ? history.filter((record) => record.memberId === selectedMemberId)
    : history;
  const filteredPayments = selectedMemberId
    ? payments.filter((payment) => payment.memberId === selectedMemberId)
    : payments;

  return (
    <div className="space-y-5">
      <header className="border-b border-prana-sand pb-4">
        <h2 className="text-xl font-semibold text-prana-espresso">Pembayaran & riwayat membership</h2>
        <p className="mt-1 text-sm text-prana-brown">
          Catat pembayaran secara manual. Pembayaran ini tidak memproses transaksi online atau memperpanjang membership otomatis.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-xl border border-prana-sand bg-white p-4">
          <p className="text-sm text-prana-brown">Pembayaran tercatat</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-prana-espresso">{payments.length}</p>
        </section>
        <section className="rounded-xl border border-prana-sand bg-white p-4">
          <p className="text-sm text-prana-brown">Jumlah pembayaran</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-prana-espresso">
            {formatCurrency(totalCollected)}
          </p>
        </section>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-prana-sand bg-white p-4 sm:p-5">
        <h3 className="text-base font-semibold text-prana-espresso">Catat pembayaran</h3>
        {error && (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {error}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="payment-member" className="mb-1 block text-sm font-medium text-prana-espresso">
              Member
            </label>
            <select
              id="payment-member"
              required
              value={selectedMemberId}
              onChange={(event) => setSelectedMemberId(event.target.value)}
              className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            >
              <option value="">Pilih member</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="payment-amount" className="mb-1 block text-sm font-medium text-prana-espresso">
              Jumlah (rupiah)
            </label>
            <input
              id="payment-amount"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              max="10000000000"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            />
          </div>
          <div>
            <label htmlFor="payment-date" className="mb-1 block text-sm font-medium text-prana-espresso">
              Tanggal pembayaran
            </label>
            <input
              id="payment-date"
              type="date"
              required
              value={paymentDate}
              onChange={(event) => setPaymentDate(event.target.value)}
              className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="payment-method" className="mb-1 block text-sm font-medium text-prana-espresso">
              Metode pembayaran
            </label>
            <select
              id="payment-method"
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value as PaymentRecord["paymentMethod"])}
              className="min-h-12 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            >
              <option value="cash">Tunai</option>
              <option value="transfer">Transfer</option>
              <option value="other">Lainnya</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="payment-notes" className="mb-1 block text-sm font-medium text-prana-espresso">
              Catatan (opsional)
            </label>
            <textarea
              id="payment-notes"
              maxLength={500}
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="w-full rounded-lg border border-prana-sand bg-white px-3 py-2 text-base text-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={isSaving || members.length === 0}
          className="min-h-11 rounded-lg bg-prana-earth px-4 text-sm font-semibold text-white hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth disabled:cursor-wait disabled:opacity-60"
        >
          {isSaving ? "Menyimpan…" : "Simpan pembayaran"}
        </button>
      </form>

      <section className="space-y-3 rounded-xl border border-prana-sand bg-white p-4 sm:p-5">
        <div>
          <h3 className="text-base font-semibold text-prana-espresso">Riwayat transaksi</h3>
          <label htmlFor="payment-history-member" className="mt-3 block text-sm font-medium text-prana-espresso">
            Filter member
          </label>
          <select
            id="payment-history-member"
            value={selectedMemberId}
            onChange={(event) => setSelectedMemberId(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-prana-sand bg-white px-3 text-base text-prana-espresso sm:max-w-sm"
          >
            <option value="">Semua member</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>{member.name}</option>
            ))}
          </select>
        </div>
        <MembershipActivityList
          history={filteredHistory}
          payments={filteredPayments}
          isLoading={isLoading}
          error={error}
          truncated={truncated}
        />
      </section>
    </div>
  );
};
