"use client";

import React from "react";
import { Icon } from "@iconify/react";
import type { ImportUndoStatus } from "../types/tableTypes";

export interface ImportUndoNoticeProps {
  status: ImportUndoStatus | null;
  busy: boolean;
  onUndo: () => void;
}

/** Info impor Excel terakhir pada tab aktif + tombol "Batalkan impor" (tampil hanya bila ada impor tercatat). */
export const ImportUndoNotice: React.FC<ImportUndoNoticeProps> = ({
  status,
  busy,
  onUndo,
}) => {
  const snapshot = status?.snapshot;
  if (!status || !snapshot) return null;

  const meta = [
    snapshot.user_name ? `oleh ${snapshot.user_name}` : "",
    snapshot.created_at_label || "",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-2xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-2">
        <Icon
          icon="solar:history-bold"
          width={18}
          className="mt-0.5 shrink-0 text-[#005baa]"
        />
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold text-slate-800">
            Impor Excel terakhir pada tab ini
          </p>
          <p className="break-words text-slate-600">
            File &quot;{snapshot.file_name}&quot;{meta && ` ${meta}`} ·{" "}
            {snapshot.rows_before} → {snapshot.rows_after} baris
          </p>
          {!status.can_undo && status.reason && (
            <p className="text-amber-700">{status.reason}</p>
          )}
        </div>
      </div>

      {status.can_undo && (
        <button
          type="button"
          onClick={onUndo}
          disabled={busy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          <Icon icon="solar:undo-left-round-bold" width={15} />
          {busy ? "Membatalkan…" : "Batalkan impor"}
        </button>
      )}
    </section>
  );
};

export default ImportUndoNotice;
