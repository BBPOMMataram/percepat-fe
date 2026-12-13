"use client";

import type { OverviewData } from "../types";
import { RiskStatCard } from "../cards/risk-stat-card";

interface OverviewCardsProps {
  overview: OverviewData | null;
  loading: boolean;
  /** Menampilkan seluruh risiko residual tinggi pada tabel di bawah (filter tabel dikosongkan). */
  onFilterResidualHigh: () => void;
  /** Membuka daftar risiko inheren tinggi (Entry Data Pengujian); kosong = kartu tidak bisa diklik. */
  onFilterInherentHigh?: () => void;
  onOpenDataQuality: () => void;
}

export function OverviewCards({
  overview,
  loading,
  onFilterResidualHigh,
  onFilterInherentHigh,
  onOpenDataQuality,
}: OverviewCardsProps) {
  const highMin = overview?.period?.high_risk_min_level ?? 16;
  // Tanpa data (gagal dimuat), tampilkan "-" — jangan angka 0 yang seolah-olah data asli.
  const n = (v: number | null | undefined) => (overview && v !== null && v !== undefined ? v : "-");

  if (loading && !overview) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 rounded-2xl border border-slate-200 bg-white animate-pulse p-4"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      <RiskStatCard
        title="Total Baris Risiko"
        value={n(overview?.total_records)}
        subtitle={overview ? `${overview.unique_risk_codes} kode unik` : undefined}
        tone="blue"
      />

      <RiskStatCard
        title={`Tinggi Inheren (≥${highMin})`}
        value={n(overview?.inherent_high)}
        tone="orange"
        onClick={onFilterInherentHigh}
      />

      <RiskStatCard
        title={`Tinggi Residual (≥${highMin})`}
        value={n(overview?.residual_high)}
        tone="red"
        onClick={onFilterResidualHigh}
      />

      <RiskStatCard
        title="Fungsi / Kategori"
        value={overview ? `${overview.functions_count} / ${overview.categories_count}` : "-"}
        tone="slate"
      />

      <RiskStatCard
        title="Temuan Kualitas Data"
        value={n(overview?.data_quality_issues)}
        subtitle={overview ? `${overview.error_issues_count} error · ${overview.warning_issues_count} warning` : undefined}
        tone="amber"
        onClick={onOpenDataQuality}
      />

      <RiskStatCard
        title="RTP / Risiko Positif"
        value={overview ? `${overview.rtp_count} / ${overview.positive_risks_count}` : "-"}
        tone="green"
      />
    </div>
  );
}
