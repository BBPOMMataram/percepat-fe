/**
 * API Service untuk Layanan Data Tabel RHPK SIPROVAL
 */

import api from "@/utils/api";
import { DEFAULT_BASE_URL } from "../constants/tableConstants";
import type { ImportUndoStatus, RowData } from "../types/tableTypes";

export interface FetchTableDataParams {
  year?: number;
  ikskId?: number | null;
  spreadsheetId?: number | null;
  tabId?: number | null;
  isRekapBalaiView?: boolean;
  isKabalai?: boolean;
  userId?: number | string | null;
  baseUrl?: string;
}

export interface ToggleMonthLockParams {
  month: number;
  year: number;
  isUnlocked: boolean;
  note: string;
  userId?: number | string | null;
  baseUrl?: string;
}

export interface UpdateTabPayload {
  updates?: Array<{
    month?: number | string;
    row_index?: number;
    key: string;
    value: any;
    note?: string;
  }>;
  rows_data?: RowData[];
  base_row_count?: number;
}

export interface ImportExcelParams {
  tabId: number;
  file: File;
  dryRun?: boolean;
  // User sudah memeriksa pratinjau dan tetap menyimpan walau struktur kolom file meragukan
  acknowledgeMismatch?: boolean;
  // PIC/Admin: tab yang judul kolomnya berbeda dari file diganti total sesuai file
  replaceHeaders?: boolean;
  userId?: number | string | null;
  baseUrl?: string;
}

export interface TabImportUndoParams {
  tabId: number;
  userId?: number | string | null;
  baseUrl?: string;
}

export interface ImportUndoResponse {
  status: string;
  message?: string;
  data: ImportUndoStatus;
}

export interface UndoTabImportResponse {
  status: string;
  message?: string;
  data: { tab_id: number; undo: ImportUndoStatus };
}

export interface UploadExcelParams {
  file: File;
  year: number;
  // Pratinjau per tab tanpa menyimpan
  dryRun?: boolean;
  // User sudah memeriksa pratinjau dan tetap menyimpan walau ada tab yang strukturnya meragukan
  acknowledgeMismatch?: boolean;
  // PIC/Admin: tab yang judul kolomnya berbeda dari file diganti total sesuai file
  replaceHeaders?: boolean;
  userId?: number | string | null;
  baseUrl?: string;
}

export const buildAuthQuery = (userId?: number | string | null): string => {
  return userId ? `?user_id=${userId}` : "";
};

export const fetchTableData = async (params: FetchTableDataParams) => {
  const baseUrl = params.baseUrl || DEFAULT_BASE_URL;
  const authQuery = buildAuthQuery(params.userId);
  const qYear = params.year ? `&year=${params.year}` : "";
  const qIksk = params.ikskId ? `&iksk_id=${params.ikskId}` : "";
  const qSp = params.spreadsheetId ? `&spreadsheet_id=${params.spreadsheetId}` : "";
  const qTab = params.tabId ? `&tab_id=${params.tabId}` : "";
  const qKabalai = params.isRekapBalaiView
    ? "&rekap_balai_only=1&read_only=1"
    : params.isKabalai
      ? "&is_kabalai=1"
      : "";

  const url = `${baseUrl}/api/test-local-table${authQuery}${qYear}${qIksk}${qSp}${qTab}${qKabalai}`;
  return api.get(url);
};

export const toggleMonthLock = async (params: ToggleMonthLockParams) => {
  const baseUrl = params.baseUrl || DEFAULT_BASE_URL;
  const authQuery = buildAuthQuery(params.userId);
  return api.post(
    `${baseUrl}/api/test-local-table/toggle-month-lock${authQuery}`,
    {
      month: params.month,
      year: params.year,
      is_unlocked: params.isUnlocked,
      note: params.note,
    },
  );
};

export const updateTab = async (
  tabId: number,
  payload: UpdateTabPayload,
  userId?: number | string | null,
  baseUrl: string = DEFAULT_BASE_URL,
) => {
  const authQuery = buildAuthQuery(userId);
  return api.post(
    `${baseUrl}/api/test-local-table/tab/${tabId}/update${authQuery}`,
    payload,
  );
};

export const getSpreadsheetExportUrl = (
  spreadsheetId: number,
  mode: "all" | "locked" | "active" | string = "all",
  userId?: number | string | null,
  baseUrl: string = DEFAULT_BASE_URL,
): string => {
  // FEAT-001: parameter digabung dengan "&" (sebelumnya "?mode=locked?user_id=..." membuat mode terkunci gagal)
  const userQuery = userId ? `&user_id=${encodeURIComponent(String(userId))}` : "";
  return `${baseUrl}/api/test-local-table/spreadsheet/${spreadsheetId}/export?mode=${encodeURIComponent(mode)}${userQuery}`;
};

export const importTabExcel = async (params: ImportExcelParams) => {
  const baseUrl = params.baseUrl || DEFAULT_BASE_URL;
  const authQuery = buildAuthQuery(params.userId);
  const formData = new FormData();
  formData.append("file", params.file);
  if (params.dryRun) {
    formData.append("dry_run", "1");
  }
  if (params.acknowledgeMismatch) {
    formData.append("acknowledge_mismatch", "1");
  }
  if (params.replaceHeaders) {
    formData.append("replace_headers", "1");
  }
  return api.post(
    `${baseUrl}/api/test-local-table/tab/${params.tabId}/import-excel${authQuery}`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
};

export const uploadExcel = async (params: UploadExcelParams) => {
  const baseUrl = params.baseUrl || DEFAULT_BASE_URL;
  const authQuery = buildAuthQuery(params.userId);
  const formData = new FormData();
  formData.append("file", params.file);
  formData.append("year", String(params.year));
  if (params.dryRun) {
    formData.append("dry_run", "1");
  }
  if (params.acknowledgeMismatch) {
    formData.append("acknowledge_mismatch", "1");
  }
  if (params.replaceHeaders) {
    formData.append("replace_headers", "1");
  }
  return api.post(
    `${baseUrl}/api/test-local-table/upload${authQuery}`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
};

const tabImportUndoUrl = (params: TabImportUndoParams): string =>
  `${params.baseUrl || DEFAULT_BASE_URL}/api/test-local-table/tab/${params.tabId}/import-undo${buildAuthQuery(params.userId)}`;

/** Impor Excel terakhir pada tab dan apakah user ini masih dapat membatalkannya. */
export const fetchImportUndoStatus = async (params: TabImportUndoParams) =>
  api.get<ImportUndoResponse>(tabImportUndoUrl(params));

/** Batalkan impor Excel terakhir: isi tab dikembalikan ke sebelum impor. */
export const undoTabImport = async (params: TabImportUndoParams) =>
  api.post<UndoTabImportResponse>(tabImportUndoUrl(params));

/* Rincian produk TMS/TMK (Data detil Pengujian, tab sarana sarprod/sardis, Data Detil Iklan dan Label) */
export type TmsDetailField = {
  key: string;
  label: string;
  required?: boolean;
  max?: number;
  multiline?: boolean;
  /** Bawaan teks; "select" = pilihan options; "list" = daftar baris item_fields (mis. temuan label) */
  type?: "text" | "select" | "list";
  options?: string[];
  item_fields?: TmsDetailField[];
  /** Sebutan satu baris daftar, mis. "Temuan" */
  item_label?: string;
  max_items?: number;
  placeholder?: string;
  help?: string;
};

export type TmsDetailListRow = Record<string, string>;
export type TmsDetailValue = string | TmsDetailListRow[];
export type TmsDetailItem = Record<string, TmsDetailValue>;

/** Set isian untuk jenis baris tertentu (mis. Label / Iklan di IKSK 11) */
export type TmsDetailFieldSet = { hint?: string | null; fields: TmsDetailField[] };

export type TmsDetailTarget = {
  /** Posisi baris di tabel (row_index), untuk tombol Rincian di sel */
  row_index?: number | null;
  column_key: string;
  column_label: string;
  month: number | null;
  month_name: string | null;
  row_key: string;
  row_label: string;
  /** Angka TMS/TMK bulan itu; null bila belum diisi atau tidak bisa dipastikan */
  expected: number | null;
  /** Kunci set isian di field_sets; "default" = fields */
  field_set?: string;
  items: TmsDetailItem[];
  filled: number;
  can_edit: boolean;
  updated_by_name: string | null;
  updated_at: string | null;
};

export type TmsDetailResponse = {
  applies: boolean;
  /** Istilah di layar: "TMS" (hasil uji) atau "TMK" (pemeriksaan sarana / iklan & label) */
  term?: string;
  fields: TmsDetailField[];
  field_sets?: Record<string, TmsDetailFieldSet>;
  targets: TmsDetailTarget[];
};

export const fetchTmsDetails = async (
  tabId: number,
  userId?: number | string | null,
  baseUrl: string = DEFAULT_BASE_URL,
): Promise<TmsDetailResponse> => {
  const res = await api.get(
    `${baseUrl}/api/test-local-table/tab/${tabId}/tms-details${buildAuthQuery(userId)}`,
  );
  return res.data?.data ?? { applies: false, fields: [], targets: [] };
};

export const saveTmsDetails = async (
  tabId: number,
  payload: { column_key: string; row_key: string; items: TmsDetailItem[] },
  userId?: number | string | null,
  baseUrl: string = DEFAULT_BASE_URL,
) => {
  return api.put(
    `${baseUrl}/api/test-local-table/tab/${tabId}/tms-details${buildAuthQuery(userId)}`,
    payload,
  );
};

export const rhpkApiService = {
  buildAuthQuery,
  fetchTableData,
  toggleMonthLock,
  updateTab,
  getSpreadsheetExportUrl,
  importTabExcel,
  uploadExcel,
  fetchImportUndoStatus,
  undoTabImport,
  fetchTmsDetails,
  saveTmsDetails,
};

export default rhpkApiService;
