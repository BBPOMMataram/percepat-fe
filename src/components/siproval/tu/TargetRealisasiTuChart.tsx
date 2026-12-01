"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Bar, BarChart, XAxis, YAxis, CartesianGrid } from "recharts";
import { RefreshCw } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/bar-chart";
import { Badge } from "@/components/ui/badge";
import api from "@/utils/api";

const baseUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL_SIPROVAL || "http://localhost:8000";

// BBPOM Official Colors:
// Green (Target): #00a651 (Vibrant BBPOM Green - Solid Polos)
// Royal Blue (Realisasi): #005baa (BBPOM Signature Blue - Solid Polos)

export type DataPeriodMode = "quarterly" | "monthly";
export type DataMetricMode = "volume" | "budget";

export type ChartItem = {
  label: string;
  target: number;
  realisasi: number;
  capaianPercent: number;
  targetFormatted: string;
  realisasiFormatted: string;
};

type LiveDataState = {
  is_live_data: boolean;
  source: string;
  last_synced_at: string;
  total_ro: number;
  quarterly_volume: ChartItem[];
  quarterly_budget: ChartItem[];
  monthly_volume: ChartItem[];
  monthly_budget: ChartItem[];
};

const EMPTY_LIVE_DATA: LiveDataState = {
  is_live_data: false,
  source: "",
  last_synced_at: "",
  total_ro: 0,
  quarterly_volume: [],
  quarterly_budget: [],
  monthly_volume: [],
  monthly_budget: [],
};

const toChartItems = (value: unknown): ChartItem[] =>
  Array.isArray(value) ? (value as ChartItem[]) : [];

/**
 * Ringkasan periode terakhir yang sudah berisi data.
 * Data API bersifat kumulatif: target = target/pagu tahunan, realisasi = kumulatif s.d. periode
 * (lihat ApiTuDashboardChartController). Karena itu nilai antar periode TIDAK boleh dijumlahkan.
 */
function summarizeCumulative(items: ChartItem[]) {
  let target = 0;
  let realisasi = 0;
  let targetLabel = "";
  let realisasiLabel = "";

  items.forEach((item) => {
    const t = Number(item.target) || 0;
    const r = Number(item.realisasi) || 0;
    if (t > 0) {
      target = t;
      targetLabel = item.label;
    }
    if (r > 0 && r >= realisasi) {
      realisasi = r;
      realisasiLabel = item.label;
    }
  });

  return { target, realisasi, targetLabel, realisasiLabel, hasData: target > 0 || realisasi > 0 };
}

// Target color is vibrant BBPOM Green (#00a651) - solid
const buildVolumeChartConfig = (roSuffix: string) =>
  ({
    target: {
      label: `Target Volume${roSuffix}`,
      color: "#00a651", // BBPOM Green
    },
    realisasi: {
      label: `Realisasi Volume${roSuffix}`,
      color: "#005baa", // BBPOM Royal Blue
    },
  }) satisfies ChartConfig;

const budgetChartConfig = {
  target: {
    label: "Pagu Anggaran (DIPA)",
    color: "#00a651", // BBPOM Green
  },
  realisasi: {
    label: "Realisasi Anggaran (Serapan)",
    color: "#005baa", // BBPOM Royal Blue
  },
} satisfies ChartConfig;

export interface TargetRealisasiTuChartProps {
  isKabalaiView?: boolean;
  /** Tahun anggaran yang ditampilkan; default tahun berjalan. */
  year?: number;
}

export default function TargetRealisasiTuChart({
  isKabalaiView = false,
  year = new Date().getFullYear(),
}: TargetRealisasiTuChartProps) {
  // Default to 'budget' (Anggaran Rp) instead of 'volume'
  const [metricMode, setMetricMode] = useState<DataMetricMode>("budget");
  const [periodMode, setPeriodMode] = useState<DataPeriodMode>("quarterly");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Data riil dari /api/tu/dashboard-chart/{year}
  const [liveData, setLiveData] = useState<LiveDataState>(EMPTY_LIVE_DATA);

  const loadChartData = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const url = `${baseUrl}/api/tu/dashboard-chart/${year}${forceRefresh ? "?refresh=1" : ""}`;
      const res = await api.get(url);
      const d = res.data?.data;
      if (d) {
        setLiveData({
          is_live_data: Boolean(d.is_live_data),
          source: typeof d.source === "string" ? d.source : "",
          last_synced_at: typeof d.last_synced_at === "string" ? d.last_synced_at : "",
          total_ro: Number(d.summary?.total_ro) || 0,
          quarterly_volume: toChartItems(d.quarterly_volume),
          quarterly_budget: toChartItems(d.quarterly_budget),
          monthly_volume: toChartItems(d.monthly_volume),
          monthly_budget: toChartItems(d.monthly_budget),
        });
        setLoadError(null);
      } else {
        setLiveData(EMPTY_LIVE_DATA);
        setLoadError("Data grafik tidak tersedia dari server.");
      }
    } catch (err) {
      console.warn("Gagal mengambil live data chart dashboard:", err);
      setLiveData(EMPTY_LIVE_DATA);
      setLoadError("Gagal memuat data grafik. Coba tekan Perbarui Data.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [year]);

  useEffect(() => {
    loadChartData(false);
  }, [loadChartData]);

  // Determine active chart data directly from live data state
  const activeChartData = useMemo<ChartItem[]>(() => {
    if (periodMode === "quarterly") {
      return metricMode === "volume"
        ? liveData.quarterly_volume
        : liveData.quarterly_budget;
    } else {
      return metricMode === "volume"
        ? liveData.monthly_volume
        : liveData.monthly_budget;
    }
  }, [periodMode, metricMode, liveData]);

  // Ringkasan: target/pagu dan realisasi kumulatif pada periode terakhir yang berisi data
  // (volume & anggaran sama-sama kumulatif, jadi tidak dijumlahkan antar periode).
  const stats = useMemo(() => {
    const { target, realisasi, targetLabel, realisasiLabel, hasData } =
      summarizeCumulative(activeChartData);
    const ratio = target > 0 ? (realisasi / target) * 100 : 0;
    const deltaPercent = ratio - 100;
    const formatValue = (val: number) =>
      metricMode === "volume" ? `${val.toLocaleString("id-ID")} Output` : formatCurrency(val);

    return {
      hasData,
      hasTarget: target > 0,
      targetLabel,
      realisasiLabel,
      avgCapaian: Number(ratio.toFixed(1)),
      deltaFormatted: `${deltaPercent > 0 ? "+" : ""}${deltaPercent.toFixed(1)}%`,
      isSurplus: deltaPercent >= 0,
      totalTargetFormatted: target > 0 ? formatValue(target) : "-",
      totalRealisasiFormatted: realisasi > 0 ? formatValue(realisasi) : "-",
    };
  }, [activeChartData, metricMode]);

  const roSuffix = liveData.total_ro > 0 ? ` (${liveData.total_ro} RO)` : "";
  const volumeChartConfig = useMemo(() => buildVolumeChartConfig(roSuffix), [roSuffix]);
  const activeConfig = metricMode === "volume" ? volumeChartConfig : budgetChartConfig;
  const periodWord = periodMode === "quarterly" ? "triwulan" : "bulan";

  return (
    <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-xs transition hover:shadow-sm">
      <CardHeader className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#005baa]">
              <span className="h-2 w-2 rounded-full bg-[#005baa]"></span>
              Monitoring Kinerja TU {year}
            </span>

            {/* Live Data Status Indicator */}
            {liveData.is_live_data && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                Basis Data Realisasi Live
              </span>
            )}

            {stats.hasTarget && (
              <Badge
                variant="outline"
                className={`flex items-center gap-1 border-none px-2.5 py-0.5 text-xs font-semibold ${
                  stats.isSurplus
                    ? "bg-emerald-500/10 text-emerald-700"
                    : "bg-blue-500/10 text-blue-700"
                }`}
              >
                Rasio Capaian {stats.avgCapaian}%
              </Badge>
            )}
          </div>

          <CardTitle className="mt-2 text-xl font-bold tracking-tight text-slate-900">
            Perbandingan Target vs. Realisasi{" "}
            {metricMode === "volume"
              ? `Volume${liveData.total_ro > 0 ? ` ${liveData.total_ro}` : ""} Rincian Output (RO)`
              : "Anggaran Belanja (Pagu DIPA)"}
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            {liveData.source
              ? `Sumber: ${liveData.source}${liveData.last_synced_at ? ` (diperbarui ${liveData.last_synced_at})` : ""}.`
              : `Data riil Realisasi RO & Mapping Anggaran ${year}.`}
          </CardDescription>
        </div>

        {/* View Switchers & Refresh Button */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Refresh / Sync Live Data */}
          <button
            type="button"
            onClick={() => loadChartData(true)}
            disabled={isRefreshing || isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 hover:text-[#005baa] disabled:opacity-50"
            title="Sinkronkan pembaruan data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-[#005baa]" : ""}`} />
            <span>{isRefreshing ? "Menyinkronkan..." : "Perbarui Data"}</span>
          </button>

          {/* Metric Selector: Anggaran (Rp) vs Volume RO */}
          <div className="flex items-center rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMetricMode("budget")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                metricMode === "budget"
                  ? "bg-white text-[#005baa] shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span>Anggaran (Rp)</span>
            </button>
            <button
              type="button"
              onClick={() => setMetricMode("volume")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                metricMode === "volume"
                  ? "bg-white text-[#005baa] shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span>Volume RO</span>
            </button>
          </div>

          {/* Period Selector: Triwulan vs Bulanan */}
          <div className="flex items-center rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPeriodMode("quarterly")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                periodMode === "quarterly"
                  ? "bg-white text-slate-800 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span>Per Triwulan</span>
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode("monthly")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                periodMode === "monthly"
                  ? "bg-white text-slate-800 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span>Per Bulan</span>
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        {/* Ringkasan Akumulasi Total Target & Realisasi */}
        <div className="mb-6 grid grid-cols-2 gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {metricMode === "volume" ? "Total Target Fisik" : "Total Target Pagu"}
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {stats.totalTargetFormatted}
            </p>
            <span className="text-[11px] text-slate-500">
              {stats.targetLabel
                ? `${metricMode === "volume" ? "Target tahunan" : "Pagu"} posisi ${stats.targetLabel} ${year}`
                : `Belum ada data ${periodWord} ${year}`}
            </span>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {metricMode === "volume" ? "Total Realisasi Fisik" : "Total Realisasi Belanja"}
            </p>
            <p className="mt-1 text-xl font-bold text-[#005baa]">
              {stats.totalRealisasiFormatted}
            </p>
            <span className="text-[11px] text-slate-500">
              {stats.realisasiLabel
                ? `Kumulatif s.d. ${stats.realisasiLabel}`
                : `Belum ada realisasi ${year}`}
            </span>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Rasio Ketercapaian
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-600">
              {stats.hasTarget ? `${stats.avgCapaian}%` : "-"}
            </p>
            <span className="text-[11px] text-slate-500">
              Realisasi dibanding target
            </span>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Status Evaluasi
            </p>
            <p className="mt-1 text-xl font-bold text-slate-800">
              {!stats.hasTarget ? "-" : stats.isSurplus ? "Sesuai Target" : "Proses Berjalan"}
            </p>
            <span className="text-[11px] text-slate-500">
              {stats.hasTarget ? `${stats.deltaFormatted} dari target` : "Target belum tersedia"}
            </span>
          </div>
        </div>

        {/* Info Banner Khusus Mode Volume RO */}
        {metricMode === "volume" && (
          <div className="mb-4 rounded-xl border border-blue-200/80 bg-blue-50/70 p-3 text-xs text-blue-900">
            <p className="leading-relaxed">
              <strong>Penjelasan Angka Volume:</strong> Data di atas merupakan akumulasi kuantitatif output fisik dari seluruh{" "}
              <strong>{liveData.total_ro > 0 ? `${liveData.total_ro} ` : ""}Rincian Output (RO)</strong> BBPOM di Mataram (antara lain sampel obat/makanan yang diuji laboratorium, sarana distribusi/produksi yang diawasi, berkas penyidikan perkara, sertifikat/rekomendasi layanan publik, serta laporan evaluasi kinerja). Target adalah target tahunan, realisasi bersifat kumulatif.
            </p>
          </div>
        )}

        {/* Bar Chart Container */}
        <div className="h-[340px] w-full">
          {isLoading ? (
            <div className="flex h-full w-full items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <RefreshCw className="h-6 w-6 animate-spin text-[#005baa]" />
                <span className="text-xs text-slate-500">Memuat visualisasi data kinerja...</span>
              </div>
            </div>
          ) : loadError || !stats.hasData ? (
            <div className="flex h-full w-full items-center justify-center rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
              {loadError || `Belum ada data ${metricMode === "volume" ? "volume RO" : "anggaran"} untuk tahun ${year}.`}
            </div>
          ) : (
            <ChartContainer config={activeConfig} className="h-full w-full">
              <BarChart
                accessibilityLayer
                data={activeChartData}
                margin={{ top: 20, right: 12, left: 12, bottom: 5 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  tickMargin={10}
                  axisLine={false}
                  className="text-xs font-semibold text-slate-600"
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  className="text-xs text-slate-400"
                  tickFormatter={(val) => {
                    if (metricMode === "budget") {
                      if (val >= 1000000000) return `${(val / 1000000000).toFixed(1)} M`;
                      if (val >= 1000000) return `${(val / 1000000).toFixed(0)} Jt`;
                    }
                    return Number(val).toLocaleString("id-ID");
                  }}
                />
                <ChartTooltip
                  cursor={{ fill: "rgba(0, 91, 170, 0.04)" }}
                  content={
                    <ChartTooltipContent
                      indicator="dot"
                      formatter={(val, name) => {
                        const num = Number(val);
                        const formatted =
                          metricMode === "budget"
                            ? `Rp ${num.toLocaleString("id-ID")}`
                            : `${num.toLocaleString("id-ID")} Output`;
                        return (
                          <div className="flex w-full items-center justify-between gap-4 font-medium">
                            <span className="text-slate-500">{name}:</span>
                            <span className="font-mono font-bold text-slate-900">{formatted}</span>
                          </div>
                        );
                      }}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent className="mt-3 text-xs font-semibold text-slate-700" />} />
                
                {/* Bar Target: Solid Polos Vibrant BBPOM Green (#00a651) */}
                <Bar
                  dataKey="target"
                  name={activeConfig.target.label}
                  fill="var(--color-target)"
                  radius={[4, 4, 0, 0]}
                />

                {/* Bar Realisasi: Solid Polos BBPOM Royal Blue (#005baa) */}
                <Bar
                  dataKey="realisasi"
                  name={activeConfig.realisasi.label}
                  fill="var(--color-realisasi)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          )}
        </div>
      </CardContent>

      <CardFooter className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 p-4 sm:flex-row sm:items-center sm:justify-between rounded-b-2xl">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="inline-block h-2 w-2 rounded-full bg-[#00a651]"></span>
          <span>Data terintegrasi otomatis dengan Basis Data Realisasi RO &amp; Budget Mapping {year}.</span>
        </div>
      </CardFooter>
    </Card>
  );
}

function formatCurrency(num: number): string {
  if (num >= 1000000000) {
    return `Rp ${(num / 1000000000).toFixed(2).replace(".", ",")} M`;
  }
  if (num >= 1000000) {
    return `Rp ${(num / 1000000).toFixed(0).replace(".", ",")} Jt`;
  }
  return `Rp ${num.toLocaleString("id-ID")}`;
}
