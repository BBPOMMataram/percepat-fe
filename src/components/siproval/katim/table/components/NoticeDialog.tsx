"use client";

import React from "react";
import type { NoticeDialogState } from "../types/tableTypes";
import { SIDEBAR_TONE } from "../constants/tableConstants";

export interface NoticeDialogProps {
  notice: NoticeDialogState | null;
  onClose: () => void;
}

/** Pemberitahuan singkat dengan satu tombol (mis. "Catatan tersimpan"), tanpa ikon, warna biru sidebar. */
export const NoticeDialog: React.FC<NoticeDialogProps> = ({
  notice,
  onClose,
}) => {
  if (!notice) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="notice-dialog-title"
      onKeyDown={(e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className={`px-5 py-3 ${SIDEBAR_TONE.solid}`}>
          <h3 id="notice-dialog-title" className="text-sm font-bold">
            {notice.title}
          </h3>
        </div>
        <p className="px-5 py-4 text-sm leading-relaxed text-slate-700">
          {notice.message}
        </p>
        <div className="flex justify-end border-t border-slate-100 px-5 py-3">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className={`rounded-lg px-5 py-2 text-xs font-bold transition ${SIDEBAR_TONE.button}`}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};

export default NoticeDialog;
