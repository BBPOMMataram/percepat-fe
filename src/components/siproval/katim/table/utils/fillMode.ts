import type { ColumnSchema } from "../types/tableTypes";
import {
  FILL_MODE_IDENTITY_LABELS,
  FILL_MODE_RESULT_LABEL_PATTERN,
  FILL_MODE_SUPPORT_LABEL_PATTERN,
  STANDARD_MONTH_NAMES,
  TABLE_VIEW_MODES,
} from "../constants/tableConstants";
import { getMonthNumberFromText } from "./tableFormatting";

export type TableViewMode = (typeof TABLE_VIEW_MODES)[keyof typeof TABLE_VIEW_MODES];

/** Konteks hak akses pengguna terhadap kolom pada tab aktif. */
export interface ColumnAccessContext {
  /** Kabalai, TU, atau dokumen baca-saja: tidak ada kolom yang bisa diisi. */
  isReadOnly: boolean;
  isPic: boolean;
  userId?: string | number | null;
  /** Katim yang ditugaskan pada IKSK dokumen ini. */
  isAssignedToIksk: boolean;
}

/**
 * Kolom yang boleh diisi pengguna. Aturannya sama dengan penanda titik hijau
 * di header tabel: kolom can_edit + izin Katim (allowed_katim_ids / penugasan IKSK).
 */
export function isColumnEditableForUser(
  col: ColumnSchema,
  ctx: ColumnAccessContext,
): boolean {
  if (ctx.isReadOnly || !col.can_edit) return false;
  const allowed = col.allowed_katim_ids;
  return (
    ctx.isPic ||
    !allowed ||
    allowed.length === 0 ||
    allowed.some((id) => String(id) === String(ctx.userId)) ||
    ctx.isAssignedToIksk
  );
}

/** Nomor bulan (1..12) yang melekat pada kolom (header induk, sub-induk, atau label); null = kolom tetap. */
export function getColumnMonthNumber(col: ColumnSchema): number | null {
  return (
    getMonthNumberFromText(col.parent_header) ||
    getMonthNumberFromText(col.sub_parent) ||
    getMonthNumberFromText(col.label)
  );
}

function columnLabel(col: ColumnSchema): string {
  return String(col.sub_label || col.label || "").trim();
}

/** Kolom identitas yang tetap tampil di Mode Isi (Bulan, Periode, Komoditi). */
export function isFillModeIdentityColumn(col: ColumnSchema): boolean {
  if (col.parent_header) return false;
  const label = columnLabel(col).toLowerCase();
  return (FILL_MODE_IDENTITY_LABELS as readonly string[]).includes(label);
}

/** Kolom pendukung: identitas, target, catatan (Kendala/RTL), dan rumus hasil persentase. */
export function isFillModeSupportColumn(col: ColumnSchema): boolean {
  if (isFillModeIdentityColumn(col)) return true;
  if (col.is_kendala || col.is_rtl || col.is_collaborative) return true;
  const label = columnLabel(col);
  if (FILL_MODE_SUPPORT_LABEL_PATTERN.test(label)) return true;
  return col.type === "formula" && FILL_MODE_RESULT_LABEL_PATTERN.test(label);
}

/**
 * Kunci kolom yang tampil di Mode Isi. Kosong bila pengguna tidak punya kolom isian
 * di tab ini (Mode Isi tidak tersedia, tampilkan Tabel Lengkap).
 */
export function getFillModeColumnKeys(
  cols: ColumnSchema[],
  ctx: ColumnAccessContext,
  monthColKey?: string | null,
): Set<string> {
  const hasEditable = cols.some((c) => isColumnEditableForUser(c, ctx));
  if (!hasEditable) return new Set();
  const keys = new Set(
    cols
      .filter((c) => isColumnEditableForUser(c, ctx) || isFillModeSupportColumn(c))
      .map((c) => c.key),
  );
  if (monthColKey) keys.add(monthColKey);
  return keys;
}

/**
 * Bulan yang tampil di Mode Isi: hanya bulan yang statusnya terbuka di Kunci Bulan
 * (diatur PIC/Admin), sama untuk semua peran. Bila status kunci bulan belum tersedia,
 * semua bulan ditampilkan agar data tidak tersembunyi.
 */
export function getFillModeMonths(
  monthLocks: Record<number, boolean>,
): Set<number> {
  const monthNumbers = STANDARD_MONTH_NAMES.map((_, index) => index + 1);
  const hasLockInfo = monthNumbers.some((m) => m in monthLocks);
  if (!hasLockInfo) return new Set(monthNumbers);
  return new Set(monthNumbers.filter((m) => monthLocks[m] === false));
}

/** Penentu apakah kolom tetap tampil pada Mode Isi (kolom tetap di tabel horizontal selalu tampil). */
export function isColumnVisibleInFillMode(
  col: ColumnSchema,
  fillKeys: Set<string>,
  isHorizontalMonthTable: boolean,
): boolean {
  if (fillKeys.has(col.key)) return true;
  return isHorizontalMonthTable && getColumnMonthNumber(col) === null;
}
