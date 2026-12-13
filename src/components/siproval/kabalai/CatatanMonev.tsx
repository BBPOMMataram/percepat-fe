"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
// Grafik disembunyikan sementara (9 Des 2026):
// import TargetRealisasiTuChart from "@/components/siproval/tu/TargetRealisasiTuChart";
import SimetrisNkoDashboard from "../dashboard/SimetrisNkoDashboard";
import IkskMonitoringSection, {
  IKSK_MONTHS,
  IKSK_RINCIAN_TABLE_VISIBLE,
  IkskFilter,
} from "../dashboard/IkskMonitoringSection";

// Dashboard Kepala Balai memakai tata letak & komponen yang sama dengan Dashboard Katim dan TU
// (banner, monitoring capaian IKSK, NKO & Kerangka Kerja Logis), dengan tombol khusus pimpinan.
// Seluruh tampilan untuk Kepala Balai bersifat baca saja; arahan diberikan lewat menu Monitoring & Evaluasi.
const BANNER_BUTTON_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs transition active:scale-95";
const BANNER_BUTTON_PRIMARY = `${BANNER_BUTTON_BASE} bg-white font-bold text-[#005baa] shadow-sm hover:bg-blue-50`;
const BANNER_BUTTON_WARNING = `${BANNER_BUTTON_BASE} bg-amber-500 font-bold text-slate-900 shadow-sm hover:bg-amber-400`;
const BANNER_BUTTON_GHOST = `${BANNER_BUTTON_BASE} bg-white/15 font-semibold text-white backdrop-blur-sm hover:bg-white/25`;

/** Halaman Kepala Balai yang dirujuk dari dashboard (sama dengan menu sidebar aktor Kabalai) */
const KABALAI_RHPK_PATH = "/siproval/rhpk/entry-data";
const KABALAI_ARAHAN_PATH = "/siproval/monev";

export default function CatatanMonev() {
  const currentYear = new Date().getFullYear();
  const { user } = useSelector((state: RootState) => state.auth);
  const userName = user?.name || user?.call_name || "Kepala Balai";

  // Periode capaian IKSK (sama dengan Dashboard Katim & TU: default bulan berjalan)
  const [selectedMonth, setSelectedMonth] = useState<string>(
    IKSK_MONTHS[new Date().getMonth()]
  );
  const [counts, setCounts] = useState({ total: 0, tercapai: 0, belum: 0 });
  const [filterRequest, setFilterRequest] = useState<{ filter: IkskFilter; nonce: number } | null>(null);
  const handleCounts = useCallback(
    (c: { total: number; tercapai: number; belum: number }) => setCounts(c),
    []
  );

  return (
    <div className="space-y-4 sm:space-y-5 lg:space-y-6">
      {/* Welcome banner (tata letak sama dengan Dashboard Katim & TU) */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#003d73] via-[#005baa] to-[#00a651] p-4 sm:p-5 lg:p-6 text-white shadow-md">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                Kepala Balai
              </span>
              <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm">
                Data Riil Rekapitulasi RHPK &amp; TU {currentYear}
              </span>
            </div>

            <h1 className="mt-2 text-xl font-bold lg:text-2xl text-white tracking-tight">
              Selamat Datang, {userName}
            </h1>
            <p className="mt-1 text-xs sm:text-[13px] text-blue-100/90 leading-relaxed">
              Pantau capaian indikator kinerja (IKSK), NKO, realisasi RO &amp;
              anggaran, serta berikan arahan pembinaan kepada tim penanggung
              jawab secara terintegrasi.
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-col xl:flex-row items-stretch sm:items-center lg:items-end xl:items-center gap-2 sm:gap-2.5 shrink-0">
            <Link href={KABALAI_RHPK_PATH} className={BANNER_BUTTON_PRIMARY}>
              <span>RHPK (Read-Only)</span>
            </Link>
            {IKSK_RINCIAN_TABLE_VISIBLE && (
              <button
                type="button"
                onClick={() => setFilterRequest({ filter: "belum", nonce: Date.now() })}
                className={BANNER_BUTTON_WARNING}
              >
                <span>IKSK Belum Tercapai ({counts.belum})</span>
              </button>
            )}
            <Link href={KABALAI_ARAHAN_PATH} className={BANNER_BUTTON_GHOST}>
              <span>Tambah Arahan Pimpinan</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Monitoring capaian IKSK (komponen bersama Dashboard Katim, TU & Kabalai) */}
      <IkskMonitoringSection
        apiPath="/api/kabalai/form-catatan"
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        rhpkHref={(id) => `${KABALAI_RHPK_PATH}?iksk_id=${id}`}
        rhpkActionLabel="Lihat IKSK"
        arahanHref={KABALAI_ARAHAN_PATH}
        filterRequest={filterRequest}
        onCountsChange={handleCounts}
        middle={
          <div className="space-y-3">
            {/* NKO, Pagu, Realisasi, Capaian & Kerangka Kerja Logis (dikendalikan filter bulan di atas) */}
            <SimetrisNkoDashboard
              initialYear={currentYear}
              selectedMonth={selectedMonth}
              onMonthChange={setSelectedMonth}
              hideMonthSelector={true}
              hideTopBar={true}
            />

            {/* Grafik disembunyikan sementara (permintaan 9 Des 2026); buka komentar ini dan import-nya untuk mengaktifkan kembali.
            <TargetRealisasiTuChart isKabalaiView={true} /> */}
          </div>
        }
      />
    </div>
  );
}
