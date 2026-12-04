"use client";

import React from "react";
import type { DocumentImportPreview } from "../types/tableTypes";
import { ImportPreviewPanel } from "./ImportPreviewPanel";

export interface DocumentImportPreviewPanelProps {
  documents: DocumentImportPreview[];
}

const TAB_STATUS_LABEL = { update: "Diperbarui", new: "Tab baru" } as const;

/** Pratinjau unggah seluruh dokumen: daftar tab yang akan tertimpa; tab bermasalah terbuka otomatis. */
export const DocumentImportPreviewPanel: React.FC<
  DocumentImportPreviewPanelProps
> = ({ documents }) => (
  <div className="space-y-4">
    {documents.map((doc) => (
      <section key={doc.file_name} className="space-y-2">
        <h4 className="text-[11px] font-bold text-slate-700">
          {doc.spreadsheet_name}
          {doc.is_new && " (dokumen baru)"}
          <span className="font-normal text-slate-500">
            {" "}
            · {doc.tabs.length} tab dari file &quot;{doc.file_name}&quot;
          </span>
        </h4>

        {doc.note && (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
            {doc.note}
          </p>
        )}

        <div className="space-y-1.5">
          {doc.tabs.map((tab) => {
            const p = tab.preview;
            return (
              <details
                key={tab.title}
                open={p.needs_acknowledge}
                className={`rounded-xl border ${
                  p.needs_acknowledge
                    ? "border-rose-200 bg-rose-50/40"
                    : "border-slate-200 bg-white"
                }`}
              >
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-[11px]">
                  <span className="font-semibold text-slate-800">
                    {tab.title}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                    {TAB_STATUS_LABEL[tab.status]}
                  </span>
                  <span className="text-slate-500">
                    {tab.rows_before} → {tab.rows_after} baris ·{" "}
                    {p.changed_rows} baris baru/berubah
                  </span>
                  {p.shifted_rows > 0 && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">
                      {p.shifted_rows} baris kolom bergeser
                    </span>
                  )}
                  {p.low_match && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">
                      Judul kolom {Math.round(p.match_ratio * 100)}% cocok
                    </span>
                  )}
                </summary>
                <div className="border-t border-slate-200 p-3">
                  <ImportPreviewPanel preview={p} />
                </div>
              </details>
            );
          })}
        </div>

        {doc.stale_tabs.length > 0 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
            {doc.stale_action === "deactivate"
              ? `Tab yang tidak ada di file akan dinonaktifkan: ${doc.stale_tabs.join(", ")}.`
              : `Tab yang tidak ada di file dibiarkan apa adanya: ${doc.stale_tabs.join(", ")}.`}
          </p>
        )}
      </section>
    ))}
  </div>
);

export default DocumentImportPreviewPanel;
