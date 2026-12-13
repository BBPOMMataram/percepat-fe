"use client";

import React, { useEffect, useState } from "react";
import type { ConfirmDialogState } from "../types/tableTypes";
import { ImportPreviewPanel } from "./ImportPreviewPanel";
import { DocumentImportPreviewPanel } from "./DocumentImportPreviewPanel";
import { SIDEBAR_TONE } from "../constants/tableConstants";

export interface ConfirmDialogModalProps {
  dialog: ConfirmDialogState | null;
  onClose: () => void;
}

/** Tanda seru bulat sebagai penanda peringatan (satu-satunya ikon di dialog ini). */
const WarningBadge: React.FC<{ danger?: boolean }> = ({ danger }) => (
  <span
    aria-hidden="true"
    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-base font-extrabold leading-none text-white ${
      danger ? "bg-red-600" : "bg-amber-500"
    }`}
  >
    !
  </span>
);

export const ConfirmDialogModal: React.FC<ConfirmDialogModalProps> = ({
  dialog,
  onClose,
}) => {
  // Kotak centang konfirmasi (acknowledgeLabel) dimulai kosong setiap pop-up baru
  const [acknowledged, setAcknowledged] = useState(false);
  useEffect(() => {
    setAcknowledged(false);
  }, [dialog]);

  if (!dialog) return null;

  const confirmBlocked = Boolean(dialog.acknowledgeLabel) && !acknowledged;
  const hasPreview = Boolean(dialog.preview || dialog.documentPreviews?.length);

  // Satu warna dasar (biru sidebar). Merah hanya untuk aksi hapus agar tidak salah tekan.
  const isDanger = dialog.tone === "rose";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        className={`w-full ${hasPreview ? "max-w-4xl max-h-[90vh] flex flex-col" : "max-w-md"} rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200`}
      >
        <div className={`shrink-0 px-6 py-4 ${SIDEBAR_TONE.solid}`}>
          <h3 id="confirm-dialog-title" className="text-lg font-bold">
            {dialog.title}
          </h3>
        </div>

        <div className={`p-6 space-y-4 ${hasPreview ? "min-h-0 overflow-y-auto" : ""}`}>
          <p className="text-base leading-relaxed text-slate-800">
            {dialog.message}
          </p>

          {dialog.note && (
            <div
              role="note"
              className={`flex items-start gap-3 rounded-lg border-2 p-3 ${
                isDanger
                  ? "border-red-500 bg-red-50 text-red-900"
                  : "border-amber-400 bg-amber-50 text-amber-950"
              }`}
            >
              <WarningBadge danger={isDanger} />
              <p className="text-base font-bold leading-snug">{dialog.note}</p>
            </div>
          )}

          {dialog.details && dialog.details.length > 0 && (
            <ul className="max-h-48 list-disc space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 py-3 pl-8 pr-3 text-sm text-slate-800">
              {dialog.details.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}

          {dialog.warnings && dialog.warnings.length > 0 && (
            <div
              role="note"
              className="flex items-start gap-3 rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-amber-950"
            >
              <WarningBadge />
              <ul className="list-disc space-y-1 pl-5 text-sm font-semibold">
                {dialog.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {dialog.preview && <ImportPreviewPanel preview={dialog.preview} />}
          {dialog.documentPreviews && dialog.documentPreviews.length > 0 && (
            <DocumentImportPreviewPanel documents={dialog.documentPreviews} />
          )}
        </div>

        {/* Di luar area gulir agar selalu terlihat di atas tombol */}
        {dialog.acknowledgeLabel && (
          <label className="mx-6 mb-4 flex shrink-0 cursor-pointer items-start gap-3 rounded-lg border-2 border-red-500 bg-red-50 p-3 text-base font-bold leading-snug text-red-900">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setAcknowledged(e.target.checked)
              }
              className="mt-0.5 h-5 w-5 shrink-0 accent-red-600 cursor-pointer"
            />
            <span>{dialog.acknowledgeLabel}</span>
          </label>
        )}

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          {!dialog.hideCancel && (
            <button
              type="button"
              autoFocus
              onClick={onClose}
              className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#014083] cursor-pointer"
            >
              {dialog.cancelLabel || "Batal"}
            </button>
          )}
          <button
            type="button"
            disabled={confirmBlocked}
            onClick={() => {
              if (confirmBlocked) return;
              const action = dialog.onConfirm;
              onClose();
              action();
            }}
            className={`h-11 rounded-lg px-6 text-base font-semibold transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-slate-300 disabled:text-slate-500 ${
              isDanger
                ? "bg-red-600 text-white hover:bg-red-700 focus-visible:outline-red-600"
                : `${SIDEBAR_TONE.button} focus-visible:outline-[#014083]`
            }`}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialogModal;
