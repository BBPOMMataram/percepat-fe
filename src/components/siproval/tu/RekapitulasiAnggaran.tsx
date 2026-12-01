"use client";

import { useEffect, useState, useMemo, useCallback, Fragment } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import api from "@/utils/api";
import BudgetBalanceTable, { BudgetBalanceIssue } from "./BudgetBalanceTable";

const baseUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL_SIPROVAL || "http://localhost:8000";

function formatRp(num: number | undefined | null): string {
  if (num === undefined || num === null || isNaN(num)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
}

function formatPct(num: number | undefined | null): string {
  if (num === undefined || num === null || isNaN(num)) return "0%";
  return `${Number(num).toFixed(2).replace(/\.00$/, "").replace(".", ",")}%`;
}

type MonthTab = {
  id: number;
  title: string;
  google_sheet_id?: string | number | null;
  is_active?: number;
  month_number?: number | null;
  total_pagu?: number;
  total_realisasi?: number;
  has_realisasi?: boolean;
};

type AllocationInfo = {
  iksk_number: number;
  percent: number;
  target: number;
  realisasi: number;
};

type KegiatanItem = {
  row_number: number;
  no: number;
  code: string;
  name: string;
  pagu: number;
  realisasi: number;
  allocations: Record<string, AllocationInfo>;
};

type IkskSummary = {
  iksk_number: number;
  full_title: string;
  total_target: number;
  total_realisasi: number;
  persentase_capaian: number;
  kegiatan_count: number;
  kegiatans: {
    code: string;
    name: string;
    percent: number;
    target: number;
    realisasi: number;
    row_number: number;
  }[];
};

type Reconciliation = {
  is_balanced: boolean;
  total_pagu_ro: number;
  total_pagu_iksk: number;
  total_realisasi_ro: number;
  total_realisasi_iksk: number;
  issues: BudgetBalanceIssue[];
};

export default function RekapitulasiAnggaran() {
  const { user } = useSelector((state: RootState) => state.auth);
  const searchParams = useSearchParams();
  const router = useRouter();

  const initialYear = searchParams.get("year") || String(new Date().getFullYear());
  const initialTabId = searchParams.get("tab") || "";

  // Filter States
  const hasYearParam = Boolean(searchParams.get("year"));
  const [showYearList, setShowYearList] = useState<boolean>(!hasYearParam);
  const [selectedYear, setSelectedYear] = useState<string>(initialYear);
  const [availableYears, setAvailableYears] = useState<string[]>([initialYear]);
  const [tabs, setTabs] = useState<MonthTab[]>([]);
  const [selectedTabId, setSelectedTabId] = useState<string>(initialTabId);

  const [tabTitle, setTabTitle] = useState("");

  // Data
  const [kegiatans, setKegiatans] = useState<KegiatanItem[]>([]);
  const [ikskSummaries, setIkskSummaries] = useState<IkskSummary[]>([]);
  const [reconciliation, setReconciliation] = useState<Reconciliation | null>(null);

  // Rincian kegiatan penyumbang yang sedang dibuka (per IKSK)
  const [selectedIkskDetail, setSelectedIkskDetail] = useState<number | null>(null);

  // Status
  const [loadingTabs, setLoadingTabs] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Fetch Available Tabs for Year
  const fetchMonthTabs = useCallback(async (yearToFetch: string) => {
    setLoadingTabs(true);
    setErrorMsg("");
    try {
      const query = user?.id ? `?user_id=${user.id}` : "";
      const res = await api.get(
        `${baseUrl}/api/budget-mapping/${yearToFetch}/tabs${query}`
      );
      const raw = res.data;

      let tabList: MonthTab[] = [];
      if (Array.isArray(raw)) {
        tabList = raw;
      } else if (Array.isArray(raw?.tabs)) {
        tabList = raw.tabs;
      } else if (Array.isArray(raw?.data?.tabs)) {
        tabList = raw.data.tabs;
      } else if (Array.isArray(raw?.data)) {
        tabList = raw.data;
      }

      setTabs(tabList);

      // Pilih tab dari query ?tab=, atau otomatis tab aktif terakhir dengan realisasi > 0
      if (tabList.length > 0) {
        const found = tabList.find((t) => String(t.id) === initialTabId);
        const latestApiId = String(raw?.latest_tab_id ?? raw?.data?.latest_tab_id ?? "");
        const latestFromApi = latestApiId
          ? tabList.find((t) => String(t.id) === latestApiId)
          : undefined;
        const latestWithReal =
          [...tabList].reverse().find(
            (t) => Boolean(t.has_realisasi) || Number(t.total_realisasi || 0) > 0
          ) || tabList[tabList.length - 1];
        const targetTab = found || latestFromApi || latestWithReal;
        setSelectedTabId(String(targetTab.id));
      } else {
        setSelectedTabId("");
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(
        e.response?.data?.message || "Gagal memuat daftar tab bulan dari server."
      );
    } finally {
      setLoadingTabs(false);
    }
  }, [user?.id, initialTabId]);

  // Fetch Available Years from API
  const fetchYears = useCallback(async () => {
    try {
      const res = await api.get(`${baseUrl}/api/budget-mapping/years`);
      const raw = res.data;
      const list = raw?.data?.years || raw?.years || raw?.data || [];
      if (Array.isArray(list) && list.length > 0) {
        const yearStrings = list
          .map((item) => (typeof item === "object" ? String(item.year) : String(item)))
          .filter(Boolean);
        if (yearStrings.length > 0) {
          setAvailableYears(Array.from(new Set(yearStrings)));
        }
      }
    } catch {
      // Keep fallback ["2026", "2025"]
    }
  }, []);

  // Fetch Detail Data for Selected Tab
  const fetchTabData = useCallback(
    async (tabIdToFetch: string, yearToFetch: string) => {
      if (!tabIdToFetch) return;
      setLoadingData(true);
      setErrorMsg("");
      try {
        const query = user?.id ? `?user_id=${user.id}` : "";
        const res = await api.get(
          `${baseUrl}/api/budget-mapping/${yearToFetch}/tab/${tabIdToFetch}${query}`
        );

        if (res.data) {
          const data = res.data.data || res.data;
          if (data.sheetTab) {
            setTabTitle(data.sheetTab.title || `Bulan Tab #${tabIdToFetch}`);
          }
          setReconciliation(data.reconciliation || null);
          if (Array.isArray(data.kegiatans)) {
            setKegiatans(data.kegiatans);
          }
          if (Array.isArray(data.iksk_summaries)) {
            setIkskSummaries(data.iksk_summaries);
          }
        }
      } catch (err: unknown) {
        const e = err as { response?: { data?: { message?: string } } };
        setErrorMsg(
          e.response?.data?.message || "Gagal memuat data rekapitulasi anggaran."
        );
      } finally {
        setLoadingData(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    fetchYears();
  }, [fetchYears]);

  useEffect(() => {
    fetchMonthTabs(selectedYear);
  }, [selectedYear, fetchMonthTabs]);

  useEffect(() => {
    if (selectedTabId) {
      fetchTabData(selectedTabId, selectedYear);
    }
  }, [selectedTabId, selectedYear, fetchTabData]);

  // Handle Month Tab Click
  const handleSelectTab = (tab: MonthTab) => {
    setSelectedTabId(String(tab.id));
    setSelectedIkskDetail(null);
    router.replace(
      `/siproval/tu/rekapitulasi-anggaran?year=${encodeURIComponent(
        selectedYear
      )}&tab=${encodeURIComponent(String(tab.id))}`,
      { scroll: false }
    );
  };

  // Total untuk tabel perbandingan: dari server (presisi penuh); cadangan dihitung dari data yang dimuat
  const balance = useMemo(() => {
    if (reconciliation) {
      return {
        totalPaguRo: reconciliation.total_pagu_ro,
        totalPaguIksk: reconciliation.total_pagu_iksk,
        totalRealisasiRo: reconciliation.total_realisasi_ro,
        totalRealisasiIksk: reconciliation.total_realisasi_iksk,
        issues: reconciliation.issues || [],
      };
    }
    const sum = (values: number[]) => values.reduce((a, b) => a + (Number(b) || 0), 0);
    return {
      totalPaguRo: sum(kegiatans.map((k) => k.pagu)),
      totalPaguIksk: sum(ikskSummaries.map((i) => i.total_target)),
      totalRealisasiRo: sum(kegiatans.map((k) => k.realisasi)),
      totalRealisasiIksk: sum(ikskSummaries.map((i) => i.total_realisasi)),
      issues: [] as BudgetBalanceIssue[],
    };
  }, [reconciliation, kegiatans, ikskSummaries]);

  const handleSelectTabId = (id: string) => {
    const tab = tabs.find((t) => String(t.id) === id);
    if (tab) handleSelectTab(tab);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Judul */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/siproval/tu" className="transition hover:text-[#005baa]">
              Tata Usaha
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">Rekapitulasi Anggaran</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900">
            Rekapitulasi Anggaran per IKSK
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pagu IKSK = Pagu kegiatan &times; persentase. Realisasi IKSK = Realisasi
            kegiatan &times; persentase.
          </p>
        </div>
        {selectedTabId && (
          <Link
            href={`/siproval/budget-mapping/year/tab?year=${selectedYear}&tab=${selectedTabId}`}
            className="inline-flex w-fit items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#005baa] transition hover:bg-slate-50"
          >
            Ubah Pagu &amp; Realisasi bulan ini
          </Link>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Pilihan tahun & bulan */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-semibold">Tahun</span>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-[#005baa] focus:outline-none"
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-semibold">Bulan</span>
          {loadingTabs ? (
            <span className="text-slate-500">Memuat...</span>
          ) : tabs.length === 0 ? (
            <span className="text-slate-500">Belum ada data bulan untuk tahun {selectedYear}.</span>
          ) : (
            <select
              value={selectedTabId}
              onChange={(e) => handleSelectTabId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-[#005baa] focus:outline-none"
            >
              {tabs.map((tab) => (
                <option key={tab.id} value={String(tab.id)}>
                  {tab.title}
                </option>
              ))}
            </select>
          )}
        </label>
      </div>

      {loadingData ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Memuat rekapitulasi {tabTitle}...
        </div>
      ) : ikskSummaries.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Belum ada data rekap untuk bulan ini.
        </div>
      ) : (
        <>
          <BudgetBalanceTable
            totalPaguRo={balance.totalPaguRo}
            totalPaguIksk={balance.totalPaguIksk}
            totalRealisasiRo={balance.totalRealisasiRo}
            totalRealisasiIksk={balance.totalRealisasiIksk}
            issues={balance.issues}
          />

          {/* Rekap seluruh IKSK */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-base font-bold text-slate-900">
                Rekap Budget Mapping seluruh IKSK{tabTitle ? ` · ${tabTitle}` : ""}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Klik &quot;Rincian&quot; untuk melihat kegiatan yang membentuk angka IKSK.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                    <th className="w-16 px-4 py-2.5 font-semibold">IKSK</th>
                    <th className="min-w-[260px] px-4 py-2.5 font-semibold">Indikator</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Pagu IKSK</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Realisasi IKSK</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Serapan</th>
                    <th className="min-w-[180px] px-4 py-2.5 font-semibold">Dari kegiatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {ikskSummaries.map((iksk) => {
                    const isOpen = selectedIkskDetail === iksk.iksk_number;
                    const serapan =
                      iksk.total_target > 0 ? (iksk.total_realisasi / iksk.total_target) * 100 : 0;
                    return (
                      <Fragment key={iksk.iksk_number}>
                        <tr className={isOpen ? "bg-blue-50/40" : ""}>
                          <td className="px-4 py-2.5 font-bold text-[#005baa]">{iksk.iksk_number}</td>
                          <td className="px-4 py-2.5">
                            <span className="line-clamp-2" title={iksk.full_title}>
                              {iksk.full_title}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatRp(iksk.total_target)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatRp(iksk.total_realisasi)}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{formatPct(serapan)}</td>
                          <td className="px-4 py-2.5">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="text-slate-700">
                                {iksk.kegiatans.length > 0
                                  ? iksk.kegiatans.map((k) => `${k.code} (${formatPct(k.percent)})`).join(", ")
                                  : "-"}
                              </span>
                              {iksk.kegiatans.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedIkskDetail(isOpen ? null : iksk.iksk_number)}
                                  className="text-sm font-semibold text-[#005baa] hover:underline"
                                >
                                  {isOpen ? "Tutup" : "Rincian"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-blue-50/40">
                            <td />
                            <td colSpan={5} className="px-4 pb-4">
                              <table className="w-full rounded-lg border border-slate-200 bg-white text-sm">
                                <thead>
                                  <tr className="border-b border-slate-200 text-left text-slate-600">
                                    <th className="px-3 py-2 font-semibold">Kegiatan</th>
                                    <th className="px-3 py-2 text-right font-semibold">Persentase</th>
                                    <th className="px-3 py-2 text-right font-semibold">Pagu &times; %</th>
                                    <th className="px-3 py-2 text-right font-semibold">Realisasi &times; %</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {iksk.kegiatans.map((k) => (
                                    <tr key={`${iksk.iksk_number}-${k.code}`}>
                                      <td className="px-3 py-2">
                                        <span className="font-semibold">{k.code}</span> {k.name}
                                      </td>
                                      <td className="px-3 py-2 text-right tabular-nums">{formatPct(k.percent)}</td>
                                      <td className="px-3 py-2 text-right tabular-nums">{formatRp(k.target)}</td>
                                      <td className="px-3 py-2 text-right tabular-nums">{formatRp(k.realisasi)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold text-slate-900">
                    <td className="px-4 py-3" colSpan={2}>
                      Total seluruh IKSK
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRp(balance.totalPaguIksk)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRp(balance.totalRealisasiIksk)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatPct(
                        balance.totalPaguIksk > 0
                          ? (balance.totalRealisasiIksk / balance.totalPaguIksk) * 100
                          : 0,
                      )}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
              Angka per baris dibulatkan ke rupiah terdekat. Baris total dihitung dari angka
              asli, jadi bisa beda beberapa rupiah dari hasil penjumlahan manual.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
