"use client";

import React, { useEffect, useState } from "react";
import { ClipboardList, RefreshCw } from "lucide-react";
import { fetchAdminAuditLogs } from "@/lib/firebase-auth-client";
import type { AuditLogRecord } from "@/types/yoga";
import { Skeleton, useDelayedSkeleton } from "@/components/common/Skeleton";

export const AuditLogManagement: React.FC = () => {
  const [records, setRecords] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isInitialLoad = loading && records.length === 0;
  const showAuditSkeleton = useDelayedSkeleton(isInitialLoad);
  const renderAuditSkeleton = isInitialLoad || showAuditSkeleton;

  const loadRecords = async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setRecords(await fetchAdminAuditLogs());
    } catch (loadError: unknown) {
      const message = loadError instanceof Error ? loadError.message : "Audit trail gagal dimuat.";
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadRecords();
  }, []);

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-serif text-xl font-bold text-prana-espresso sm:text-2xl">Activity log</h2>
          <p className="mt-2 text-sm leading-5 text-prana-brown">
            Catatan aktivitas server terbaru, termasuk pelaku, waktu, dan objek yang berubah.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRecords(true)}
          disabled={loading || refreshing}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-prana-sand bg-prana-offwhite px-4 text-sm font-semibold text-prana-earth hover:bg-prana-cream disabled:cursor-wait disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
          Perbarui
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-prana-peach bg-prana-offwhite">
        {renderAuditSkeleton ? (
          <ol
            role={showAuditSkeleton ? "status" : undefined}
            aria-label={showAuditSkeleton ? "Memuat activity log" : undefined}
            aria-hidden={!showAuditSkeleton}
            className={`divide-y divide-prana-sand transition-opacity duration-100 motion-reduce:transition-none ${
              showAuditSkeleton ? "opacity-100" : "opacity-0"
            }`}
          >
            {Array.from({ length: 4 }, (_, index) => (
              <li key={index} className="grid gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:items-start">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
                <div className="space-y-2 sm:text-right">
                  <Skeleton className="ml-auto h-4 w-24" />
                  <Skeleton className="ml-auto h-3 w-32" />
                  <Skeleton className="ml-auto h-3 w-28" />
                </div>
              </li>
            ))}
          </ol>
        ) : records.length === 0 ? (
          <div className="p-8 text-center">
            <ClipboardList className="mx-auto h-8 w-8 text-prana-brown/70" aria-hidden="true" />
            <p className="mt-2 text-sm text-prana-brown">Belum ada aktivitas tercatat.</p>
          </div>
        ) : (
          <ol className="divide-y divide-prana-sand">
            {records.map((record) => (
              <li key={record.id} className="grid gap-2 p-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:items-start">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-prana-espresso">{record.summary}</p>
                  <p className="mt-2 break-all text-xs text-prana-brown">
                    {record.action} · {record.entityType} · {record.entityId}
                  </p>
                </div>
                <div className="text-xs text-prana-brown sm:text-right">
                  <p className="font-semibold capitalize text-prana-earth">{record.actorRole}</p>
                  <p className="break-all">{record.actorEmail || record.actorId}</p>
                  <time dateTime={record.createdAt}>
                    {record.createdAt
                      ? new Date(record.createdAt).toLocaleString("id-ID")
                      : "Waktu tidak tersedia"}
                  </time>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
      {!loading && records.length > 0 && (
        <p className="text-xs text-prana-brown">Menampilkan maksimal 250 aktivitas terbaru.</p>
      )}
    </section>
  );
};
