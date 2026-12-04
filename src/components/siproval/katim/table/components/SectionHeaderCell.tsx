"use client";

import React from "react";

/**
 * Teks judul pada baris section (mis. baris judul kolom tabel bantu di bawah tabel inti).
 * Hanya teks yang ditampilkan; sel kosong, angka, atau rumus pada baris section tetap "-".
 */
export const sectionHeaderText = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (text === "" || text.startsWith("=") || !Number.isNaN(Number(text))) {
    return null;
  }
  return text;
};

export interface SectionHeaderCellProps {
  value: unknown;
}

/** Sel baris section: judul kolom tampil tebal di tengah, selain itu tanda "-". */
export const SectionHeaderCell: React.FC<SectionHeaderCellProps> = ({
  value,
}) => {
  const text = sectionHeaderText(value);

  if (text === null) {
    return (
      <td className="py-2.5 px-3 border-r border-slate-100 last:border-r-0 bg-slate-50/40 text-center text-slate-300 font-mono">
        -
      </td>
    );
  }

  return (
    <td className="py-2.5 px-3 border-r border-slate-100 last:border-r-0 bg-slate-100 text-center text-xs font-bold text-slate-700 whitespace-pre-line">
      {text}
    </td>
  );
};
