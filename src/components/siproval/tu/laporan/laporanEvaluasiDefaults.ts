import jsPDF from "jspdf";

/**
 * Nilai bawaan Laporan Evaluasi Internal TU yang dihitung dari tanggal & data, bukan ditulis tetap
 * (tanggal Berita Acara, periode bawaan, penandatangan, cover otomatis).
 */

const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const NAMA_BULAN = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const SATUAN = [
  "",
  "Satu",
  "Dua",
  "Tiga",
  "Empat",
  "Lima",
  "Enam",
  "Tujuh",
  "Delapan",
  "Sembilan",
  "Sepuluh",
  "Sebelas",
];

/** Angka ke kata bahasa Indonesia (0 – 999.999), mis. 2026 -> "Dua Ribu Dua Puluh Enam". */
export function terbilang(value: number): string {
  const n = Math.floor(Math.abs(value));
  const join = (head: string, rest: number) =>
    rest > 0 ? `${head} ${terbilang(rest)}` : head;

  if (n === 0) return "Nol";
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${terbilang(n - 10)} Belas`;
  if (n < 100) return join(`${terbilang(Math.floor(n / 10))} Puluh`, n % 10);
  if (n < 200) return join("Seratus", n - 100);
  if (n < 1000) return join(`${terbilang(Math.floor(n / 100))} Ratus`, n % 100);
  if (n < 2000) return join("Seribu", n - 1000);
  return join(`${terbilang(Math.floor(n / 1000))} Ribu`, n % 1000);
}

/** Tanggal lokal (zona waktu perangkat pengguna) dalam format input date: YYYY-MM-DD. */
export function toIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Kalimat pembuka Berita Acara dari tanggal pelaksanaan; string kosong bila tanggal tidak valid. */
export function buildOpeningText(isoDate: string, tempat: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return "";
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  if (date.getMonth() !== month - 1) return "";
  return `Pada hari ini ${NAMA_HARI[date.getDay()]}, tanggal ${terbilang(day)} ${NAMA_BULAN[month - 1]} Tahun ${terbilang(year)}, bertempat di ${tempat}, kami yang bertandatangan di bawah ini :`;
}

/**
 * Periode bawaan = triwulan terakhir yang sudah selesai, karena laporan evaluasi disusun setelah triwulan berakhir
 * (mis. Juli -> Triwulan II, Desember -> Triwulan III, Januari -> Triwulan IV tahun sebelumnya).
 */
export function defaultReportPeriod(now: Date = new Date()): { year: number; quarter: string } {
  const currentQuarter = Math.floor(now.getMonth() / 3) + 1;
  return currentQuarter === 1
    ? { year: now.getFullYear() - 1, quarter: "TW4" }
    : { year: now.getFullYear(), quarter: `TW${currentQuarter - 1}` };
}

// ==========================================
// Penandatangan (dari bbpo_auth via backend)
// ==========================================

export type Penandatangan = {
  id: string;
  nama: string;
  nip: string;
  jabatan: string;
  grup: string;
};

export type PenandatanganData = {
  kandidat: Penandatangan[];
  pihak1_id: string | null;
  pihak2_id: string | null;
};

const TTD_STORAGE_KEY = "siproval.laporanEvaluasi.penandatangan";

/** Pilihan penandatangan terakhir di perangkat ini (kenyamanan saja; data tetap dari bbpo_auth). */
export function readStoredSignatories(): { pihak1?: string; pihak2?: string } {
  try {
    const raw = window.localStorage.getItem(TTD_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function storeSignatories(value: { pihak1?: string; pihak2?: string }): void {
  try {
    window.localStorage.setItem(TTD_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // penyimpanan peramban tidak tersedia: pilihan tetap berlaku selama halaman terbuka
  }
}

// ==========================================
// Cover otomatis (teks mengikuti periode terpilih)
// ==========================================

export type CoverMode = "auto" | "image" | "pdf" | "none";

export type AutoCoverLine = {
  text: string;
  /** Ukuran huruf dalam pt. */
  fontSize: number;
  bold: boolean;
  /** Posisi baris dari tepi atas kertas A4 tegak (mm). */
  y: number;
  color?: [number, number, number];
};

const A4_PORTRAIT_HEIGHT_MM = 297;

export function buildAutoCoverLines(input: {
  title: string;
  subtitle: string;
  periode: string;
  dateLine: string;
}): AutoCoverLine[] {
  return [
    { text: "BADAN PENGAWAS OBAT DAN MAKANAN RI", fontSize: 12, bold: true, y: 40 },
    { text: "BALAI BESAR PENGAWAS OBAT DAN MAKANAN DI MATARAM", fontSize: 14, bold: true, y: 48 },
    { text: "SUB-BAGIAN TATA USAHA", fontSize: 11, bold: true, y: 118, color: [0, 91, 170] },
    { text: input.title, fontSize: 20, bold: true, y: 130 },
    { text: input.subtitle, fontSize: 14, bold: true, y: 140 },
    { text: `Periode Evaluasi: ${input.periode}`, fontSize: 11, bold: false, y: 149, color: [85, 85, 85] },
    { text: "MATARAM, NUSA TENGGARA BARAT", fontSize: 11, bold: true, y: 250 },
    { text: input.dateLine, fontSize: 10, bold: false, y: 257 },
  ];
}

/** Posisi baris cover dalam persen tinggi kertas (untuk pratinjau). */
export const coverLineTopPercent = (line: AutoCoverLine) =>
  `${(line.y / A4_PORTRAIT_HEIGHT_MM) * 100}%`;

/** Halaman cover otomatis (A4 tegak) sebagai PDF, untuk digabung di depan laporan. */
export function buildAutoCoverPdf(lines: AutoCoverLine[]): ArrayBuffer {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  lines.forEach((line) => {
    const [r, g, b] = line.color ?? [0, 0, 0];
    doc.setFont("helvetica", line.bold ? "bold" : "normal");
    doc.setFontSize(line.fontSize);
    doc.setTextColor(r, g, b);
    doc.text(line.text, pageWidth / 2, line.y, { align: "center", maxWidth: pageWidth - 40 });
  });
  return doc.output("arraybuffer");
}
