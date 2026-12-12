"use client";

import React from "react";
import type { MembershipHistoryRecord, PaymentRecord } from "@/types/yoga";

interface MembershipActivityListProps {
  history: MembershipHistoryRecord[];
  payments: PaymentRecord[];
  isLoading: boolean;
  error: string | null;
  truncated?: boolean;
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

export const MembershipActivityList: React.FC<MembershipActivityListProps> = ({
  history,
  payments,
  isLoading,
  error,
  truncated = false,
}) => (
  <section className="space-y-4 rounded-xl border border-prana-sand bg-white p-4 sm:p-5">
    <div>
      <h3 className="text-base font-semibold text-prana-espresso">Riwayat membership & pembayaran</h3>
      <p className="mt-1 text-sm text-prana-brown">
        Catatan pembayaran manual dan perpanjangan membership.
      </p>
    </div>
    {error && (
      <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
        {error}
      </p>
    )}
    {truncated && (
      <p role="status" className="rounded-lg border border-prana-sand bg-prana-cream p-3 text-sm text-prana-brown">
        Riwayat ditampilkan maksimal 2.000 catatan. Gunakan filter member untuk mempersempit data.
      </p>
    )}
    {isLoading ? (
      <p role="status" className="text-sm text-prana-brown">Memuat riwayat…</p>
    ) : history.length === 0 && payments.length === 0 ? (
      <p className="rounded-lg bg-prana-cream p-3 text-sm text-prana-brown">
        Belum ada pembayaran atau perubahan membership yang tercatat.
      </p>
    ) : (
      <div className="space-y-5">
        {history.some((record) => record.action === "renewal") && (
          <div>
            <h4 className="text-sm font-semibold text-prana-espresso">Perpanjangan membership</h4>
            <div className="mt-2 divide-y divide-prana-sand">
              {history
                .filter((record) => record.action === "renewal")
                .slice(0, 20)
                .map((record) => (
                  <article key={record.id} className="space-y-1 py-3 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-prana-espresso">
                        {record.monthsAdded} bulan, berlaku sampai {record.newValidUntil}
                      </p>
                      <time className="text-sm tabular-nums text-prana-brown">
                        {record.createdAt.slice(0, 10)}
                      </time>
                    </div>
                    {record.amount !== undefined && (
                      <p className="text-sm text-prana-brown">
                        Pembayaran terkait: {formatCurrency(record.amount)}
                      </p>
                    )}
                  </article>
                ))}
            </div>
          </div>
        )}
        {payments.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-prana-espresso">Pembayaran</h4>
            <div className="mt-2 divide-y divide-prana-sand">
              {payments.slice(0, 20).map((payment) => (
                <article key={payment.id} className="flex flex-wrap justify-between gap-2 py-3 first:pt-0">
                  <p className="text-sm font-semibold text-prana-espresso">
                    {formatCurrency(payment.amount)}
                  </p>
                  <p className="text-sm text-prana-brown">
                    {payment.paymentDate} · {payment.paymentMethod}
                  </p>
                  {payment.notes && <p className="w-full text-sm text-prana-brown">{payment.notes}</p>}
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    )}
  </section>
);
