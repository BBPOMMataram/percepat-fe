/**
 * Tabel Efisiensi (Pedoman SAKIP) pada Laporan Evaluasi Internal TU.
 * Seluruh angka & teks sel dihitung dan diformat di backend (EfisiensiSakipService),
 * sehingga pratinjau, PDF, Word, dan Excel menampilkan isi yang sama persis.
 */

/** "data_belum_tersedia" hanya untuk baris TOTAL tabel yang sama sekali belum punya data sumber. */
export type EfisiensiStatus =
  | "efisien"
  | "tidak_efisien"
  | "data_belum_tersedia";

export type EfisiensiCells = {
  output_target: string;
  output_realisasi: string;
  output_percent: string;
  input_target: string;
  input_realisasi: string;
  input_percent: string;
  ie: string;
  te: string;
  capaian_te: string;
  kesimpulan: string;
};

export type EfisiensiSummary = {
  status: EfisiensiStatus;
  cells: EfisiensiCells;
};

export type EfisiensiRow = EfisiensiSummary & {
  no: number | string;
  kode?: string;
  nama: string;
};

export type EfisiensiGroup = {
  no: string;
  sasaran: string;
  rows: EfisiensiRow[];
  summary: EfisiensiSummary;
};

export type EfisiensiData = {
  periode_label: string;
  end_month: string;
  end_month_label: string;
  kegiatan: { title: string; rows: EfisiensiRow[]; total: EfisiensiSummary };
  iksk: { title: string; groups: EfisiensiGroup[]; total: EfisiensiSummary };
  notes: string[];
  warnings: string[];
};

/** Urutan kolom nilai (setelah kolom No & nama) pada kedua tabel. */
export const EFISIENSI_VALUE_KEYS: ReadonlyArray<keyof EfisiensiCells> = [
  "output_target",
  "output_realisasi",
  "output_percent",
  "input_target",
  "input_realisasi",
  "input_percent",
  "ie",
  "te",
  "capaian_te",
  "kesimpulan",
];

/** Kolom nilai yang diisi pada baris sasaran / TOTAL (target & realisasi output beda satuan, tidak dijumlah). */
export const EFISIENSI_SUMMARY_KEYS: ReadonlyArray<keyof EfisiensiCells> =
  EFISIENSI_VALUE_KEYS.slice(2);

/** Warna mengikuti format Tabel Efisiensi pada Laporan Evaluasi Internal resmi. */
export const EFISIENSI_COLORS = {
  headerHex: "#ffc000",
  headerRgb: [255, 192, 0] as [number, number, number],
  totalHex: "#92d050",
  totalRgb: [146, 208, 80] as [number, number, number],
  sasaranHex: "#f2f2f2",
  sasaranRgb: [242, 242, 242] as [number, number, number],
};

export const efisiensiSectionTitle = (quarterName: string, year: number) =>
  `Tabel Efisiensi Kegiatan dan Indikator Kinerja s.d. ${quarterName} Tahun ${year}`;

/** Warna label kesimpulan pada menu Tabel Efisiensi (status dari backend, bukan dihitung di sini). */
export const EFISIENSI_STATUS_BADGE: Record<EfisiensiStatus, string> = {
  efisien: "border-emerald-200 bg-emerald-50 text-emerald-800",
  tidak_efisien: "border-red-200 bg-red-50 text-red-700",
  data_belum_tersedia: "border-slate-200 bg-slate-50 text-slate-600",
};

export const EFISIENSI_STATUS_LABEL: Record<EfisiensiStatus, string> = {
  efisien: "Efisien",
  tidak_efisien: "Tidak Efisien",
  data_belum_tersedia: "Data belum tersedia",
};

/** Respons GET /api/tu/tabel-efisiensi/{year}?quarter=TW1..TW4 (menu mandiri Tabel Efisiensi). */
export type TabelEfisiensiResponse = {
  year: number;
  quarter_key: string;
  quarter_name: string;
  quarter_label: string;
  available_quarters: { key: string; name: string; label: string }[];
  available_years: number[];
  sources: {
    ro_tab: string | null;
    budget_tab: string | null;
    end_month_label: string;
    /** Tab rekap triwulan Budget Mapping sumber target anggaran per IKSK; null = pagu DIPA. */
    iksk_target_tab: string | null;
  };
  generated_at: string;
  efisiensi: EfisiensiData;
};

/** Jumlah baris per status (validasi dari backend) untuk ringkasan kelengkapan data. */
export function countEfisiensiStatus(rows: ReadonlyArray<{ status: EfisiensiStatus }>): Record<EfisiensiStatus, number> {
  const counts: Record<EfisiensiStatus, number> = {
    efisien: 0,
    tidak_efisien: 0,
    data_belum_tersedia: 0,
  };
  rows.forEach((row) => {
    counts[row.status] += 1;
  });
  return counts;
}
