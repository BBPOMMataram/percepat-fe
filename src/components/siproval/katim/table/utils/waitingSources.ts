import type { RowFormulaContext } from "../types/tableTypes";

/** Rujukan ke sheet/tab lain: 'Nama Tab'!A1 atau NamaTab!A1 */
const SHEET_REF_RE = /(?:'([^']+)'|([A-Za-z0-9_.]+))!\$?[A-Za-z]{1,3}\$?\d+/g;
/** Huruf kolom (dengan/tanpa nomor baris) yang bukan nama fungsi */
const COLUMN_REF_RE = /\$?\b([A-Za-z]{1,3})\$?(\d+)?\b(?!\s*\()/g;

export type WaitingInfo = {
  /** Kode galat hasil rumus, mis. #DIV/0! atau #N/A */
  error: string;
  /** Kolom baris ini atau tab rujukan yang datanya belum lengkap */
  sources: string[];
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

const columnLabel = (col: WaitingColumn): string =>
  String(col.label || col.sub_label || col.col_letter || col.key).trim();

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
  const sources: string[] = [];
  const add = (name: string) => {
    const text = name.trim();
    if (text && !sources.includes(text)) sources.push(text);
  };

  for (const match of formula.matchAll(SHEET_REF_RE)) {
    add(match[1] ?? match[2] ?? "");
  }

  const byLetter = new Map(
    columns.map((c) => [String(c.col_letter || "").toUpperCase().trim(), c] as const),
  );
  for (const match of formula.replace(SHEET_REF_RE, " ").matchAll(COLUMN_REF_RE)) {
    const ref = byLetter.get(match[1].toUpperCase());
    if (ref && ref.key !== col.key && isMissing(row, ref.key)) {
      add(columnLabel(ref));
    }
  }

  return { error, sources };
}
