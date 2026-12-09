"use client";

import { useEffect, useState } from "react";
import { Clock, Lock } from "lucide-react";
import { simanrisApi } from "../lib/simanrisApi";
import type { SubmissionStatus, SubmissionType } from "../types";
import { formatDateWita } from "./shared";

/**
 * Banner jadwal pengisian (Kelola Tanggal Pengisian). Hanya informasi: penolakan
 * isian di luar jadwal tetap ditegakkan backend.
 */
export function SubmissionWindowBanner({ type, periodId }: { type: SubmissionType; periodId?: number | null }) {
  const [status, setStatus] = useState<SubmissionStatus | null>(null);

  useEffect(() => {
    let alive = true;
    simanrisApi
      .getSubmissionStatus(type, periodId)
      .then((s) => {
        if (alive) setStatus(s);
      })
      .catch(() => {
        if (alive) setStatus(null);
      });
    return () => {
      alive = false;
    };
  }, [type, periodId]);

  if (!status || !status.enforced) return null;

  if (status.is_open && status.current) {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        <Clock className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <span className="font-semibold">{status.current.name}</span> dibuka sampai{" "}
          <span className="font-semibold">{formatDateWita(status.current.ends_at, true)} WITA</span>.
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <Lock className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        {status.message ?? `Periode pengisian ${status.type_label} sedang tidak dibuka.`}
        {status.next && (
          <span className="block text-xs text-amber-800">
            Jadwal berikutnya: {status.next.name} ({formatDateWita(status.next.starts_at, true)} –{" "}
            {formatDateWita(status.next.ends_at, true)} WITA)
          </span>
        )}
      </div>
    </div>
  );
}
