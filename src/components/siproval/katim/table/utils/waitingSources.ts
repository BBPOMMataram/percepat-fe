import type { RowFormulaContext } from "../types/tableTypes";

/** Rujukan ke sheet/tab lain: 'Nama Tab'!A1 atau NamaTab!A1 */
const SHEET_REF_RE = /(?:'([^']+)'|([A-Za-z0-9_.]+))!\$?[A-Za-z]{1,3}\$?\d+/g;
/** Huruf kolom (dengan/tanpa nomor baris) yang bukan nama fungsi */
const COLUMN_REF_RE = /\$?\b([A-Za-z]{1,3})\$?(\d+)?\b(?!\s*\()/g;
/** Kode di depan nama tab, mis. "11B" dari "11B. % Iklan Kos" */
const TAB_CODE_RE = /^(\d+[A-Za-z]{0,2})(?=[.\s])/;
/** Nama tab tanpa kode dipotong agar label sel tetap pendek (nama lengkap ada di tooltip) */
const TAB_NAME_MAX = 16;

export type WaitingSource = {
  /** Teks pendek, sama dengan penanda di header tabel: "[H]" atau "tab 11B" */
  short: string;
  /** Keterangan lengkap untuk tooltip: "[H] % Iklan Kos" atau "tab 11B. % Iklan Kos" */
  full: string;
};

export type WaitingInfo = {
  /** Kode galat hasil rumus, mis. #DIV/0! atau #N/A */
  error: string;
  /** Kolom baris ini atau tab rujukan yang datanya belum lengkap */
  sources: WaitingSource[];
};

/** Kolom tab yang dibutuhkan: dipakai tabel Katim maupun PIC (tipe kolomnya berbeda) */
export type WaitingColumn = {
  key: string;
  col_letter?: string | null;
  label?: string | null;
  sub_label?: string | null;
  formula?: string | null;
};

export type WaitingRow = RowFormulaContext & { cells?: Record<string, any> };

const columnSource = (col: WaitingColumn): WaitingSource => {
  const letter = String(col.col_letter || "").toUpperCase().trim();
  const label = String(col.label || col.sub_label || "").trim();
  const short = letter ? `[${letter}]` : label || col.key;
  return { short, full: label && letter ? `${short} ${label}` : short };
};

const tabSource = (tabName: string): WaitingSource => {
  const name = tabName.trim();
  const code = name.match(TAB_CODE_RE)?.[1];
  const shortName =
    code ?? (name.length > TAB_NAME_MAX ? `${name.slice(0, TAB_NAME_MAX).trim()}…` : name);
  return { short: `tab ${shortName}`, full: `tab ${name}` };
};

const isMissing = (row: WaitingRow, key: string): boolean => {
  const value = row.cells?.[key];
  return Boolean(row.errors?.[key]) || value === null || value === undefined || value === "";
};

/**
 * Sel rumus yang hasilnya galat (disimpan 0 untuk tampilan): sebutkan sumber yang datanya belum lengkap,
 * yaitu tab rujukan pada rumus dan kolom baris ini yang masih galat/kosong. Null bila sel tidak galat.
 */
export function describeWaitingSources(
  row: WaitingRow | null | undefined,
  col: WaitingColumn,
  columns: WaitingColumn[],
): WaitingInfo | null {
  const error = row?.errors?.[col.key];
  if (!row || !error) return null;

  const formula = String(row.formulas?.[col.key] ?? col.formula ?? "");
  const sources: WaitingSource[] = [];
  const add = (source: WaitingSource) => {
    if (source.short && !sources.some((s) => s.full === source.full)) sources.push(source);
  };

  for (const match of formula.matchAll(SHEET_REF_RE)) {
    const tabName = (match[1] ?? match[2] ?? "").trim();
    if (tabName) add(tabSource(tabName));
  }

  const byLetter = new Map(
    columns.map((c) => [String(c.col_letter || "").toUpperCase().trim(), c] as const),
  );
  for (const match of formula.replace(SHEET_REF_RE, " ").matchAll(COLUMN_REF_RE)) {
    const ref = byLetter.get(match[1].toUpperCase());
    if (ref && ref.key !== col.key && isMissing(row, ref.key)) {
      add(columnSource(ref));
    }
  }

  return { error, sources };
}
