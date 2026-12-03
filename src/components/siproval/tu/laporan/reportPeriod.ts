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
