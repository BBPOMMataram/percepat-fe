"use client";

import React from "react";
import {
  describeWaitingSources,
  type WaitingColumn,
  type WaitingRow,
} from "../utils/waitingSources";

export interface FormulaCellValueProps {
  row: WaitingRow | null | undefined;
  col: WaitingColumn;
  /** Seluruh kolom tab (bukan hanya yang sedang tampil), untuk nama kolom sumber */
  columns: WaitingColumn[];
  /** Isi sel bila hasil rumusnya bukan galat */
  children: React.ReactNode;
}

/**
 * Isi sel rumus. Bila hasil rumus galat (mis. data sumber belum diisi), tampil keterangan
 * "Menunggu data: <sumber>" sebagai pengganti angka 0, tanpa mengubah nilai atau rumusnya.
 */
export const FormulaCellValue: React.FC<FormulaCellValueProps> = ({
  row,
  col,
  columns,
  children,
}) => {
  const waiting = describeWaitingSources(row, col, columns);
  if (!waiting) return <>{children}</>;

  return (
    <span
      className="inline-flex flex-col items-start text-left leading-tight font-sans text-[11px] font-medium text-amber-700"
      title={`Hasil rumus ${waiting.error}: data sumber belum lengkap. Nilai terhitung otomatis setelah datanya terisi.`}
    >
      <span>{waiting.sources.length ? "Menunggu data:" : "Data belum lengkap"}</span>
      {waiting.sources.length > 0 && (
        <span className="font-semibold">{waiting.sources.join(", ")}</span>
      )}
    </span>
  );
};
