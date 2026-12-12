"use client";

import React, { useEffect, useState } from "react";
import { fetchMembershipRecords } from "@/lib/firebase-auth-client";
import type { MembershipHistoryRecord, PaymentRecord } from "@/types/yoga";
import { MembershipActivityList } from "@/components/common/MembershipActivityList";

export const MemberMembershipActivity: React.FC<{ memberId: string }> = ({ memberId }) => {
  const [history, setHistory] = useState<MembershipHistoryRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchMembershipRecords(memberId)
      .then((records) => {
        if (!active) return;
        setHistory(records.history);
        setPayments(records.payments);
        setTruncated(records.truncated);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        console.error("Could not load member membership history:", loadError);
        setError(loadError instanceof Error ? loadError.message : "Riwayat gagal dimuat.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [memberId]);

  return (
    <MembershipActivityList
      history={history}
      payments={payments}
      isLoading={isLoading}
      error={error}
      truncated={truncated}
    />
  );
};
