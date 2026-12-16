import React from "react";

export type TabItem = {
  id: number;
  spreadsheet_id: number;
  title: string;
};

export type SpreadsheetItem = {
  id: number;
  name: string;
  year: number;
  is_readonly?: boolean;
  is_balai_rekap?: boolean;
  /** Khusus PIC: false bila IKSK dokumen ini diampu PIC lain (lihat saja) */
  pic_can_write?: boolean;
  /** Nama PIC pengampu IKSK dokumen ini */
  pic_names?: string[];
  tabs: TabItem[];
};

export type ColumnSchema = {
  key: string;
  col_letter: string;
  label: string;
  type:
    | "readonly"
    | "editable"
    | "formula"
    | "editable_cumulative"
    | "editable_collab_cumulative";
  formula: string | null;
  can_edit: boolean;
  allowed_katim_ids?: string[];
  is_collaborative?: boolean;
  is_cumulative?: boolean;
  is_kendala?: boolean;
  is_rtl?: boolean;
  parent_header?: string | null;
  sub_label?: string | null;
  sub_parent?: string | null;
  hidden?: boolean;
  is_hidden?: boolean;
  // Kolom yang isinya dikelola modul lain, tidak bisa diedit di tabel (termasuk oleh PIC).
  // "rekap_rhpk": kolom catatan tab master Rekap, diubah lewat menu Rekap RHPK.
  managed_by?: string | null;
};

export type RowData = {
  row_index?: number;
  month?: number;
  month_name?: string;
  is_locked: boolean;
  is_current: boolean;
  can_edit_row?: boolean;
  pic_name?: string;
  row_name?: string;
  is_month_row?: boolean;
  is_total?: boolean;
  is_updated?: boolean;
  // Baris yang ditambahkan di browser dan belum tersimpan ke server
  is_new_client_row?: boolean;
  // Rumus asli tiap sel & nomor baris Excel (dari impor file) untuk perhitungan ulang yang benar
  formulas?: Record<string, string> | null;
  errors?: Record<string, string> | null;
  excel_row?: number | null;
  cells: Record<string, any>;
};

export type ActiveTabDetail = {
  id: number;
  title: string;
  columns_schema: ColumnSchema[];
  rows_data: RowData[];
};

export type YearItem = {
  id: number;
  year_number: number;
  desc?: string;
};

export type IkskItem = {
  id: number;
  /** Nomor IKSK tahun ini ("IKSK n"); ID bisa berbeda antar tahun */
  nomor?: number;
  name: string;
};

export type NoteItem = {
  num?: number | null;
  text: string;
  author: string;
  /** Waktu catatan disimpan (ISO dari server); null bila catatan lama belum tercatat waktunya. */
  addedAt?: string | null;
};

/** Satu entri `{col}_notes_meta` yang disimpan backend untuk tiap catatan Kendala/RTL. */
export type NoteMetaEntry = {
  author?: string;
  text?: string;
  added_at?: string | null;
};

/** Pemberitahuan satu tombol (mis. "Catatan tersimpan"). */
export type NoticeDialogState = {
  title: string;
  message: string;
};

export type IncompleteValidationModal = {
  isOpen: boolean;
  rowIndex: number;
  rowKey: number;
  monthName: string;
  isKendalaMissing: boolean;
  isRtlMissing: boolean;
  kendalaCol?: ColumnSchema;
  rtlCol?: ColumnSchema;
};

export type ValidationModalState = IncompleteValidationModal;

export type CollabModalState = {
  isOpen: boolean;
  rowKey: number;
  rowIndex?: number;
  colKey: string;
  colLabel: string;
  colLetter: string;
  monthName: string;
  isLocked: boolean;
  notes: NoteItem[];
  newNoteText: string;
  editingIndex: number | null;
  editingText: string;
  /** Aturan isian dari server; diisi hanya untuk kolom Kendala/RTL */
  noteRules?: import("../utils/narrativeRule").NoteRules | null;
  /** Nama isian untuk pesan aturan, mis. "Kendala" atau "RTL" */
  noteLabel?: string;
  /** Pesan aturan isian terakhir (ditampilkan di modal) */
  noteError?: string;
};

export type ConfirmDialogState = {
  tone: "emerald" | "amber" | "rose";
  icon: string;
  title: string;
  message: string;
  // Teks peringatan tebal di bawah pesan utama (cth: "Data akan terupdate")
  note?: string;
  details?: string[];
  warnings?: string[];
  confirmLabel: string;
  cancelLabel?: string;
  hideCancel?: boolean;
  // Pratinjau impor Excel (kecocokan kolom & contoh hasil) yang ditampilkan di pop-up
  preview?: ImportPreview;
  // Pratinjau unggah seluruh dokumen (per file, per tab)
  documentPreviews?: DocumentImportPreview[];
  // Bila diisi, tombol konfirmasi aktif setelah kotak centang dengan teks ini dicentang
  acknowledgeLabel?: string;
  onConfirm: () => void;
};

/** Pratinjau impor Excel per tab dari server (summary.preview pada dry-run). */
export type ImportPreview = {
  columns: Array<{ key: string; letter: string; label: string }>;
  // match: true cocok, false berbeda, null tidak dinilai (kolom tanpa judul)
  column_check: Array<{
    letter: string;
    tab_label: string;
    file_label: string | null;
    match: boolean | null;
  }>;
  match_ratio: number;
  low_match: boolean;
  month_column: string | null;
  shifted_rows: number;
  needs_acknowledge: boolean;
  changed_rows: number;
  sample_rows: Array<{ excel_row: number | null; cells: Record<string, string> }>;
  sample_limit: number;
};

/** Pratinjau unggah seluruh dokumen (dry_run pada .../test-local-table/upload), satu entri per file. */
export type DocumentImportPreview = {
  file_name: string;
  spreadsheet_name: string;
  is_new: boolean;
  tabs: Array<{
    title: string;
    status: "update" | "new";
    rows_before: number;
    rows_after: number;
    preview: ImportPreview;
  }>;
  stale_tabs: string[];
  // deactivate: tab lama yang tidak ada di file dinonaktifkan; keep: dibiarkan (file hanya sebagian sheet)
  stale_action: "deactivate" | "keep" | null;
  needs_acknowledge: boolean;
  note: string | null;
};

/** Impor Excel terakhir pada tab yang dapat dibatalkan (GET/POST .../import-undo). */
export type ImportUndoStatus = {
  available: boolean;
  snapshot: {
    id: number;
    user_name: string | null;
    file_name: string | null;
    rows_before: number;
    rows_after: number;
    created_at: string | null;
    created_at_label: string | null;
  } | null;
  can_undo: boolean;
  reason: string | null;
};

export type RowFormulaContext = {
  formulas?: Record<string, string> | null;
  // Sel yang di Excel bernilai galat (#DIV/0! dsb.; disimpan 0 untuk tampilan)
  errors?: Record<string, string> | null;
  excel_row?: number | null;
};

export interface TestLocalTableKatimProps {
  isKabalaiReadOnly?: boolean;
  rekapBalaiOnly?: boolean;
  /**
   * Mode Rekap Balai khusus Ketua Tim: hanya tab "A. Capaian RAPK" yang ditampilkan
   * (tab lain tidak bisa dipilih dan daftar tab disembunyikan).
   */
  rekapBalaiCapaianOnly?: boolean;
  headerRightSlot?: React.ReactNode;
}

export interface CollabNumModalState {
  isOpen: boolean;
  rowKey: number;
  rowIndex: number;
  monthName: string;
  col: ColumnSchema;
  contributors: Record<
    string,
    { user_id: string; author: string; value: number; updated_at?: string }
  >;
  myValue: string;
  canEdit: boolean;
}

export type HeaderGroup = {
  parent: string | null;
  cols: ColumnSchema[];
};
