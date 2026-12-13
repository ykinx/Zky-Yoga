"use client";

import React from "react";
import type { MembershipHistoryRecord, PaymentRecord } from "@/types/yoga";
import { Skeleton, useDelayedSkeleton } from "@/components/common/Skeleton";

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
}) => {
  const isInitialActivityLoad = isLoading && history.length === 0 && payments.length === 0;
  const showActivitySkeleton = useDelayedSkeleton(isInitialActivityLoad);
  const renderActivitySkeleton = isInitialActivityLoad || showActivitySkeleton;

  return (
    <section className="space-y-4 rounded-xl border border-prana-sand bg-white p-4 sm:p-6">
    <div>
      <h3 className="text-base font-semibold text-prana-espresso">Riwayat membership & pembayaran</h3>
      <p className="mt-2 text-sm text-prana-brown">
        Catatan pembayaran manual dan perpanjangan membership.
      </p>
    </div>
    {error && (
      <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {error}
      </p>
    )}
    {truncated && (
      <p role="status" className="rounded-lg border border-prana-sand bg-prana-cream p-4 text-sm text-prana-brown">
        Riwayat ditampilkan maksimal 2.000 catatan. Gunakan filter member untuk mempersempit data.
      </p>
    )}
    {renderActivitySkeleton ? (
      <div
        role={showActivitySkeleton ? "status" : undefined}
        aria-label={showActivitySkeleton ? "Memuat riwayat membership dan pembayaran" : undefined}
        aria-hidden={!showActivitySkeleton}
        className={`space-y-2 transition-opacity duration-100 motion-reduce:transition-none ${
          showActivitySkeleton ? "opacity-100" : "opacity-0"
        }`}
      >
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="space-y-2 border-b border-prana-sand py-4 last:border-b-0">
            <div className="flex flex-wrap justify-between gap-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="h-4 w-36" />
          </div>
        ))}
      </div>
    ) : history.length === 0 && payments.length === 0 ? (
      <p className="rounded-lg bg-prana-cream p-4 text-sm text-prana-brown">
        Belum ada pembayaran atau perubahan membership yang tercatat.
      </p>
    ) : (
      <div className="space-y-6">
        {history.some((record) => record.action === "renewal") && (
          <div>
            <h4 className="text-sm font-semibold text-prana-espresso">Perpanjangan membership</h4>
            <div className="mt-2 divide-y divide-prana-sand">
              {history
                .filter((record) => record.action === "renewal")
                .slice(0, 20)
                .map((record) => (
                  <article key={record.id} className="space-y-2 py-4 first:pt-0">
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
                <article key={payment.id} className="flex flex-wrap justify-between gap-2 py-4 first:pt-0">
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
};
