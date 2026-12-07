"use client";

import React from "react";
import {
  describeWaitingSources,
  type WaitingColumn,
  type WaitingRow,
} from "../utils/waitingSources";

/** Jumlah sumber yang ditulis di sel; sisanya diringkas "+N" (daftar lengkap di tooltip) */
const MAX_SOURCES_SHOWN = 3;

export interface FormulaCellValueProps {
  row: WaitingRow | null | undefined;
  col: WaitingColumn;
  /** Seluruh kolom tab (bukan hanya yang sedang tampil), untuk huruf dan nama kolom sumber */
  columns: WaitingColumn[];
  /** Isi sel bila hasil rumusnya bukan galat */
  children: React.ReactNode;
}

/**
 * Isi sel rumus. Bila hasil rumus galat (mis. data sumber belum diisi), tampil keterangan pendek
 * "Menunggu [H], [J]" (huruf kolom sama dengan header) sebagai pengganti angka 0,
 * tanpa mengubah nilai atau rumusnya. Nama kolom/tab lengkap ada di tooltip.
 */
export const FormulaCellValue: React.FC<FormulaCellValueProps> = ({
  row,
  col,
  columns,
  children,
}) => {
  const waiting = describeWaitingSources(row, col, columns);
  if (!waiting) return <>{children}</>;

  const { error, sources } = waiting;
  const shown = sources.slice(0, MAX_SOURCES_SHOWN).map((s) => s.short);
  const hidden = sources.length - shown.length;
  const detail = sources.length
    ? `Belum lengkap: ${sources.map((s) => s.full).join("; ")}.`
    : "Data sumber belum lengkap.";

  return (
    <span
      className="inline-block text-left leading-tight font-sans text-[11px] font-medium text-amber-700"
      title={`Hasil rumus ${error}. ${detail} Nilai terhitung otomatis setelah datanya terisi.`}
    >
      {sources.length ? (
        <>
          Menunggu <span className="font-semibold">{shown.join(", ")}</span>
          {hidden > 0 && <span className="font-semibold"> +{hidden}</span>}
        </>
      ) : (
        "Belum lengkap"
      )}
    </span>
  );
};
