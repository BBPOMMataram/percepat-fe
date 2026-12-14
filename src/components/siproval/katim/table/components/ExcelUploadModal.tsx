"use client";

import React from "react";
import type { ActiveTabDetail } from "../types/tableTypes";
import { MAX_EXCEL_SIZE_MB } from "../constants/tableConstants";

export interface ExcelUploadModalProps {
  isOpen: boolean;
  activeTab: ActiveTabDetail | null;
  uploadMode: "tab" | "spreadsheet";
  uploadFile: File | null;
  uploadError: string;
  uploadInfo: string;
  uploading: boolean;
  checkingUpload: boolean;
  onClose: () => void;
  onModeChange: (mode: "tab" | "spreadsheet") => void;
  onFileSelect: (file: File | null, error?: string | null) => void;
  onSubmit: () => void;
  /** PIC/Admin: tampilkan opsi ganti judul kolom sesuai file */
  canReplaceHeaders?: boolean;
  replaceHeaders?: boolean;
  onReplaceHeadersChange?: (value: boolean) => void;
}

export const validateExcelFile = (file: File | null): string | null => {
  if (!file) return "Silakan pilih file Excel terlebih dahulu.";
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!["xlsx", "xls"].includes(ext)) {
    return `Format file ".${ext}" tidak didukung. Gunakan file Microsoft Excel (.xlsx / .xls).`;
  }
  if (file.size === 0) return "File yang dipilih kosong (0 KB).";
  if (file.size > MAX_EXCEL_SIZE_MB * 1024 * 1024) {
    return `Ukuran file ${(file.size / 1024 / 1024).toFixed(1)} MB melebihi batas maksimal ${MAX_EXCEL_SIZE_MB} MB.`;
  }
  return null;
};

const MODE_OPTIONS: ReadonlyArray<{
  value: "tab" | "spreadsheet";
  title: string;
  hint: string;
}> = [
  { value: "tab", title: "Tab ini saja", hint: "Hanya tab yang sedang dibuka" },
  {
    value: "spreadsheet",
    title: "Seluruh dokumen",
    hint: "Semua tab di dokumen ini",
  },
];

export const ExcelUploadModal: React.FC<ExcelUploadModalProps> = ({
  isOpen,
  activeTab,
  uploadMode,
  uploadFile,
  uploadError,
  uploadInfo,
  uploading,
  checkingUpload,
  onClose,
  onModeChange,
  onFileSelect,
  onSubmit,
  canReplaceHeaders = false,
  replaceHeaders = false,
  onReplaceHeadersChange,
}) => {
  if (!isOpen) return null;

  const busy = uploading || checkingUpload;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="excel-upload-title"
        className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-[#005baa] px-6 py-5">
          <div className="min-w-0">
            <h3
              id="excel-upload-title"
              className="text-lg font-bold text-white"
            >
              Unggah File Excel
            </h3>
            {activeTab && (
              <p className="mt-0.5 truncate text-sm text-white/85">
                Tab: {activeTab.title}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Tutup"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="space-y-6 p-6">
          {/* Langkah 1: lingkup */}
          <fieldset>
            <legend className="mb-2 text-base font-semibold text-slate-900">
              1. Mau perbarui apa?
            </legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-3">
              {MODE_OPTIONS.map((opt) => {
                const selected = uploadMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onModeChange(opt.value)}
                    disabled={busy}
                    className={`flex items-start gap-3 rounded-xl border-2 p-3.5 text-left transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005baa] disabled:cursor-not-allowed ${
                      selected
                        ? "border-[#005baa] bg-[#005baa]/5"
                        : "border-slate-300 bg-white hover:border-[#005baa]/60"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        selected ? "border-[#005baa]" : "border-slate-400"
                      }`}
                    >
                      {selected && (
                        <span className="h-2.5 w-2.5 rounded-full bg-[#005baa]" />
                      )}
                    </span>
                    <span>
                      <span className="block text-base font-semibold text-slate-900">
                        {opt.title}
                      </span>
                      <span className="mt-0.5 block text-sm text-slate-600">
                        {opt.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Langkah 2: file */}
          <div>
            <p className="mb-2 text-base font-semibold text-slate-900">
              2. Pilih file Excel
            </p>
            <div
              className={`relative rounded-xl border-2 border-dashed p-5 text-center transition ${
                uploadFile
                  ? "border-[#005baa] bg-[#005baa]/5"
                  : "border-slate-300 bg-slate-50 hover:border-[#005baa]"
              }`}
            >
              <input
                type="file"
                accept=".xlsx,.xls"
                disabled={busy}
                aria-label="Pilih file Excel (.xlsx atau .xls)"
                onChange={(e) => {
                  const picked = e.target.files?.[0] || null;
                  e.target.value = "";
                  if (!picked) return;
                  const fileErr = validateExcelFile(picked);
                  onFileSelect(picked, fileErr);
                }}
                className="absolute inset-0 h-full w-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
              />
              {uploadFile ? (
                <div>
                  <p className="break-all text-base font-semibold text-slate-900">
                    {uploadFile.name}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {(uploadFile.size / 1024).toFixed(1)} KB
                  </p>
                  <span className="mt-3 inline-block rounded-lg border border-[#005baa] bg-white px-4 py-2 text-sm font-semibold text-[#005baa]">
                    Ganti file
                  </span>
                </div>
              ) : (
                <div>
                  <span className="inline-block rounded-lg bg-[#005baa] px-5 py-2.5 text-base font-semibold text-white">
                    Pilih File
                  </span>
                  <p className="mt-3 text-sm text-slate-600">
                    atau tarik file ke sini (.xlsx / .xls)
                  </p>
                </div>
              )}
            </div>
          </div>

          <p className="border-l-4 border-[#005baa] bg-[#005baa]/5 py-2 pl-3 pr-2 text-sm text-slate-800">
            Data yang sudah ada akan <strong>diperbarui</strong> sesuai isi
            file, bukan ditambah sebagai baris baru.
          </p>

          {canReplaceHeaders && (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-300 bg-white px-3 py-3">
              <input
                type="checkbox"
                checked={replaceHeaders}
                disabled={busy}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  onReplaceHeadersChange?.(e.target.checked)
                }
                className="mt-1 h-5 w-5 accent-[#005baa]"
              />
              <span className="text-sm text-slate-800">
                <span className="block font-semibold">
                  Ganti juga judul kolom sesuai file
                </span>
                Pakai bila judul kolom di sistem salah dan tidak berubah saat
                diunggah ulang.
              </span>
            </label>
          )}

          {uploadError && (
            <p
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800"
            >
              {uploadError}
            </p>
          )}

          {uploadInfo && (
            <p
              role="status"
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm font-medium text-amber-900"
            >
              {uploadInfo}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005baa] transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            Batal
          </button>

          <button
            type="button"
            disabled={!uploadFile || busy}
            onClick={onSubmit}
            className="inline-flex h-11 min-w-28 items-center justify-center gap-2 rounded-lg bg-[#005baa] px-6 text-base font-semibold text-white hover:bg-[#004281] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005baa] transition cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
          >
            {busy ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-r-transparent" />
                <span>{uploading ? "Menyimpan..." : "Memeriksa..."}</span>
              </>
            ) : (
              <span>Simpan</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExcelUploadModal;
