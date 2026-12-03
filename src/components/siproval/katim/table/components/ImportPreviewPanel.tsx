"use client";

import React from "react";
import { Icon } from "@iconify/react";
import type { ImportPreview } from "../types/tableTypes";

export interface ImportPreviewPanelProps {
  preview: ImportPreview;
}

const MATCH_STATUS = {
  match: { label: "Cocok", className: "text-emerald-700" },
  mismatch: { label: "Berbeda", className: "text-rose-700 font-bold" },
  unchecked: { label: "–", className: "text-slate-400" },
} as const;

const matchStatus = (match: boolean | null) =>
  match === null
    ? MATCH_STATUS.unchecked
    : match
      ? MATCH_STATUS.match
      : MATCH_STATUS.mismatch;

/** Isi pop-up konfirmasi impor Excel: kecocokan judul kolom file vs tab dan contoh baris hasil sebelum disimpan. */
export const ImportPreviewPanel: React.FC<ImportPreviewPanelProps> = ({
  preview,
}) => {
  const checked = preview.column_check.filter((c) => c.match !== null);
  const matched = checked.filter((c) => c.match === true).length;
  const isMonthColumn = (label: string) =>
    preview.shifted_rows > 0 && label === preview.month_column;

  return (
    <div className="space-y-3">
      {preview.shifted_rows > 0 && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] font-semibold leading-relaxed text-rose-800">
          <Icon
            icon="solar:danger-triangle-bold"
            width={15}
            className="shrink-0 mt-0.5"
          />
          <span>
            {preview.shifted_rows} baris hasil impor berisi teks yang bukan nama
            bulan pada kolom &quot;{preview.month_column}&quot;. Kemungkinan
            kolom pada file bergeser. Periksa contoh hasil di bawah sebelum
            menyimpan.
          </span>
        </div>
      )}

      {preview.column_check.length > 0 && (
        <section className="space-y-1.5">
          <h4 className="text-[11px] font-bold text-slate-700">
            Kecocokan judul kolom file dengan tab
            {checked.length > 0 && ` (${matched} dari ${checked.length} cocok)`}
          </h4>
          <div className="max-h-40 overflow-auto rounded-xl border border-slate-200">
            <table className="w-full text-[11px]">
              <thead className="sticky top-0 bg-slate-100 text-left text-slate-600">
                <tr>
                  <th className="px-2.5 py-1.5 font-semibold">Kolom</th>
                  <th className="px-2.5 py-1.5 font-semibold">Judul di tab</th>
                  <th className="px-2.5 py-1.5 font-semibold">Judul di file</th>
                  <th className="px-2.5 py-1.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.column_check.map((c) => {
                  const status = matchStatus(c.match);
                  return (
                    <tr
                      key={c.letter}
                      className={c.match === false ? "bg-rose-50/60" : ""}
                    >
                      <td className="px-2.5 py-1 font-mono text-slate-500">
                        {c.letter}
                      </td>
                      <td className="px-2.5 py-1 text-slate-800">
                        {c.tab_label || "–"}
                      </td>
                      <td className="px-2.5 py-1 text-slate-800">
                        {c.file_label ?? "(tidak ada)"}
                      </td>
                      <td className={`px-2.5 py-1 ${status.className}`}>
                        {status.label}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="space-y-1.5">
        <h4 className="text-[11px] font-bold text-slate-700">
          Contoh hasil setelah disimpan
          {preview.changed_rows > 0 &&
            ` (${preview.sample_rows.length} dari ${preview.changed_rows} baris baru/berubah)`}
        </h4>
        {preview.changed_rows === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
            Tidak ada baris baru atau berubah.
          </p>
        ) : (
          <div className="max-h-56 overflow-auto rounded-xl border border-slate-200">
            <table className="min-w-full text-[11px] whitespace-nowrap">
              <thead className="sticky top-0 bg-slate-100 text-left text-slate-600">
                <tr>
                  <th className="px-2.5 py-1.5 font-semibold">Baris Excel</th>
                  {preview.columns.map((col) => (
                    <th
                      key={col.key}
                      className={`px-2.5 py-1.5 font-semibold ${
                        isMonthColumn(col.label) ? "bg-rose-100 text-rose-800" : ""
                      }`}
                    >
                      <span className="font-mono text-slate-400">
                        {col.letter}
                      </span>{" "}
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preview.sample_rows.map((row, i) => (
                  <tr key={`${row.excel_row ?? "x"}-${i}`}>
                    <td className="px-2.5 py-1 font-mono text-slate-500">
                      {row.excel_row ?? "–"}
                    </td>
                    {preview.columns.map((col) => (
                      <td
                        key={col.key}
                        title={row.cells[col.key]}
                        className={`max-w-[16rem] truncate px-2.5 py-1 text-slate-800 ${
                          isMonthColumn(col.label) ? "bg-rose-50" : ""
                        }`}
                      >
                        {row.cells[col.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default ImportPreviewPanel;
