"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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

/** Angka rupiah dengan pemisah titik untuk kolom isian (mis. 9.472.733.000). */
function formatNumber(num: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
    Number.isFinite(num) ? num : 0,
  );
}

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
  allocation_source?: "tahunan" | "tab" | "belum_dipetakan";
};

/** Target & Realisasi per IKSK = Pagu/Realisasi kegiatan x persen (pratinjau; nilai final dihitung server tanpa pembulatan). */
function recalcAllocations(keg: KegiatanItem): KegiatanItem {
  const allocations: Record<string, AllocationInfo> = {};
  Object.entries(keg.allocations || {}).forEach(([ikskNum, alloc]) => {
    const share = (Number(alloc.percent) || 0) / 100;
    allocations[ikskNum] = {
      ...alloc,
      target: (Number(keg.pagu) || 0) * share,
      realisasi: (Number(keg.realisasi) || 0) * share,
    };
  });
  return { ...keg, allocations };
}

/** Kolom isian rupiah: tampil dengan titik ribuan, hanya menerima angka. */
function RupiahInput({
  value,
  onChange,
  label,
  invalid = false,
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
  invalid?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
        Rp
      </span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={label}
        value={formatNumber(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^0-9]/g, "");
          onChange(digits ? Number(digits) : 0);
        }}
        className={`w-full min-w-[170px] rounded-lg border bg-white py-2 pl-10 pr-3 text-right text-base tabular-nums text-slate-900 focus:outline-none focus:ring-2 ${
          invalid
            ? "border-red-400 focus:ring-red-200"
            : "border-slate-300 focus:border-[#005baa] focus:ring-blue-100"
        }`}
      />
    </div>
  );
}

export default function BudgetMappingTable() {
  const { user } = useSelector((state: RootState) => state.auth);
  const searchParams = useSearchParams();
  const year = searchParams.get("year") || String(new Date().getFullYear());
  const urlTabId = searchParams.get("tab") || "";
  const [resolvedTabId, setResolvedTabId] = useState<string>(urlTabId);
  const tabId = urlTabId || resolvedTabId;

  const [tabTitle, setTabTitle] = useState("Bulan");
  const [localKegiatans, setLocalKegiatans] = useState<KegiatanItem[]>([]);
  const [initialKegiatans, setInitialKegiatans] = useState<KegiatanItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [mappingSource, setMappingSource] = useState<"tahunan" | "tab" | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  async function loadTable(overrideTabId?: string) {
    setLoading(true);
    setErrorMsg("");
    try {
      const query = user?.id ? `?user_id=${user.id}` : "";
      let targetTabId = overrideTabId || urlTabId || resolvedTabId;

      if (!targetTabId) {
        const tabsRes = await api.get(
          `${baseUrl}/api/budget-mapping/${year}/tabs${query}`,
        );
        const tabsRaw = tabsRes.data;
        const tabList: {
          id: number;
          has_realisasi?: boolean;
          total_realisasi?: number;
        }[] = Array.isArray(tabsRaw?.tabs)
          ? tabsRaw.tabs
          : Array.isArray(tabsRaw?.data?.tabs)
            ? tabsRaw.data.tabs
            : [];
        const latestApiId = String(
          tabsRaw?.latest_tab_id ?? tabsRaw?.data?.latest_tab_id ?? "",
        );
        const fallbackTab =
          [...tabList]
            .reverse()
            .find(
              (t) =>
                Boolean(t.has_realisasi) || Number(t.total_realisasi || 0) > 0,
            ) || tabList[tabList.length - 1];
        targetTabId =
          latestApiId || (fallbackTab ? String(fallbackTab.id) : "");

        if (!targetTabId) {
          setErrorMsg("Belum ada tab bulan aktif pada tahun anggaran ini.");
          return;
        }
        setResolvedTabId(targetTabId);
      }

      const res = await api.get(
        `${baseUrl}/api/budget-mapping/${year}/tab/${targetTabId}${query}`,
      );

      if (res.data) {
        const data = res.data.data || res.data;
        if (data.sheetTab?.title) setTabTitle(data.sheetTab.title);

        setMappingSource(data.mapping_source === "tahunan" ? "tahunan" : data.mapping_source === "tab" ? "tab" : null);
        setWarnings(Array.isArray(data.warnings) ? data.warnings : []);

        if (Array.isArray(data.kegiatans)) {
          const cloned: KegiatanItem[] = JSON.parse(
            JSON.stringify(data.kegiatans),
          );
          setLocalKegiatans(cloned);
          setInitialKegiatans(JSON.parse(JSON.stringify(data.kegiatans)));
        }
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(
        e.response?.data?.message ||
          "Gagal memuat rincian tabel anggaran dari backend.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.id) {
      if (urlTabId) {
        setResolvedTabId(urlTabId);
      }
      loadTable(urlTabId || undefined);
    }
  }, [year, urlTabId, user?.id]);

  // Kegiatan yang Pagu/Realisasinya diubah tetapi belum disimpan
  const changedKegiatans = useMemo(
    () =>
      localKegiatans.filter((keg) => {
        const initial = initialKegiatans.find((ik) => ik.row_number === keg.row_number);
        return (
          !initial ||
          Number(initial.pagu) !== Number(keg.pagu) ||
          Number(initial.realisasi) !== Number(keg.realisasi)
        );
      }),
    [localKegiatans, initialKegiatans],
  );

  // Perbandingan total kegiatan vs total IKSK (ikut berubah saat angka diketik)
  const balance = useMemo(() => {
    let totalPaguRo = 0;
    let totalRealisasiRo = 0;
    let totalPaguIksk = 0;
    let totalRealisasiIksk = 0;
    const issues: BudgetBalanceIssue[] = [];

    localKegiatans.forEach((keg) => {
      totalPaguRo += Number(keg.pagu) || 0;
      totalRealisasiRo += Number(keg.realisasi) || 0;
      let percentSum = 0;
      Object.values(keg.allocations || {}).forEach((alloc) => {
        totalPaguIksk += Number(alloc.target) || 0;
        totalRealisasiIksk += Number(alloc.realisasi) || 0;
        percentSum += Number(alloc.percent) || 0;
      });
      if (Math.abs(percentSum - 100) > 0.0001) {
        issues.push({
          code: keg.code,
          type: percentSum === 0 ? "belum_dipetakan" : percentSum < 100 ? "kurang_dari_100" : "lebih_dari_100",
          total_percent: percentSum,
        });
      }
    });

    return { totalPaguRo, totalRealisasiRo, totalPaguIksk, totalRealisasiIksk, issues };
  }, [localKegiatans]);

  const updateKegiatan = (rowNumber: number, field: "pagu" | "realisasi", value: number) => {
    setSuccessMsg("");
    setLocalKegiatans((prev) =>
      prev.map((keg) =>
        keg.row_number === rowNumber ? recalcAllocations({ ...keg, [field]: value }) : keg,
      ),
    );
  };

  const handleReset = () => {
    setLocalKegiatans(JSON.parse(JSON.stringify(initialKegiatans)));
    setSuccessMsg("");
    setErrorMsg("");
  };

  // Simpan hanya Pagu & Realisasi kegiatan yang berubah
  const handleSave = async () => {
    if (changedKegiatans.length === 0) {
      setErrorMsg("Belum ada angka yang diubah.");
      return;
    }
    setSaving(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const res = await api.post(`${baseUrl}/api/budget-mapping/${year}/tab/${tabId}/update`, {
        user_id: user?.id,
        items: changedKegiatans.map((keg) => ({
          row_number: keg.row_number,
          pagu: Number(keg.pagu) || 0,
          realisasi: Number(keg.realisasi) || 0,
        })),
      });
      const count = changedKegiatans.length;
      await loadTable();
      setSuccessMsg(res.data?.message || `Pagu & Realisasi ${count} kegiatan tersimpan.`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      setErrorMsg(e.response?.data?.message || "Gagal menyimpan. Silakan coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  const ikskText = (keg: KegiatanItem) => {
    const list = Object.values(keg.allocations || {});
    if (list.length === 0) return "Belum ada";
    return list
      .sort((a, b) => a.iksk_number - b.iksk_number)
      .map((a) => `IKSK ${a.iksk_number} (${formatPct(a.percent)})`)
      .join(", ");
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Judul & petunjuk */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/siproval/budget-mapping" className="transition hover:text-[#005baa]">
              Budget Mapping
            </Link>
            <span>/</span>
            <Link
              href={`/siproval/budget-mapping/year?year=${year}`}
              className="transition hover:text-[#005baa]"
            >
              Tahun {year}
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">{tabTitle}</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900">Pagu &amp; Realisasi {tabTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Isi Pagu dan Realisasi tiap kegiatan, lalu klik <strong>Simpan</strong>. Target dan
            realisasi per IKSK dihitung otomatis dari persentase.
          </p>
        </div>
        {tabId && (
          <Link
            href={`/siproval/tu/rekapitulasi-anggaran?year=${year}&tab=${tabId}`}
            className="inline-flex w-fit items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#005baa] transition hover:bg-slate-50"
          >
            Lihat rekap per IKSK
          </Link>
        )}
      </div>

      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </div>
      )}
      {!loading && mappingSource === "tab" && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Mapping tahunan {year} belum ditetapkan. Sementara persentase diambil dari file Excel
          bulan ini.
        </div>
      )}
      {!loading && warnings.length > 0 && (
        <ul className="list-disc rounded-lg border border-amber-200 bg-amber-50 py-3 pl-8 pr-4 text-sm text-amber-800">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Memuat data {tabTitle}...
        </div>
      ) : localKegiatans.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Belum ada kegiatan pada bulan ini.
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

          {/* Tabel isian */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                    <th className="w-12 px-4 py-3 font-semibold">No</th>
                    <th className="min-w-[260px] px-4 py-3 font-semibold">Kegiatan</th>
                    <th className="px-4 py-3 font-semibold">Pagu</th>
                    <th className="px-4 py-3 font-semibold">Realisasi</th>
                    <th className="min-w-[200px] px-4 py-3 font-semibold">Dibagi ke IKSK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {localKegiatans.map((keg, idx) => {
                    const overPagu = (Number(keg.realisasi) || 0) > (Number(keg.pagu) || 0);
                    const isChanged = changedKegiatans.some((c) => c.row_number === keg.row_number);
                    return (
                      <tr key={keg.row_number} className={isChanged ? "bg-amber-50/60" : ""}>
                        <td className="px-4 py-3 align-top text-slate-500">{idx + 1}</td>
                        <td className="px-4 py-3 align-top">
                          <span className="font-bold text-[#005baa]">{keg.code}</span>
                          <span className="mt-0.5 block text-slate-700">{keg.name}</span>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <RupiahInput
                            label={`Pagu ${keg.code}`}
                            value={Number(keg.pagu) || 0}
                            onChange={(v) => updateKegiatan(keg.row_number, "pagu", v)}
                          />
                        </td>
                        <td className="px-4 py-3 align-top">
                          <RupiahInput
                            label={`Realisasi ${keg.code}`}
                            value={Number(keg.realisasi) || 0}
                            invalid={overPagu}
                            onChange={(v) => updateKegiatan(keg.row_number, "realisasi", v)}
                          />
                          {overPagu && (
                            <span className="mt-1 block text-sm text-red-600">Melebihi pagu</span>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top text-slate-700">{ikskText(keg)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold text-slate-900">
                    <td className="px-4 py-3" colSpan={2}>
                      Total {localKegiatans.length} kegiatan
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRp(balance.totalPaguRo)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRp(balance.totalRealisasiRo)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Tombol simpan */}
          <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-md sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-slate-700">
              {changedKegiatans.length > 0
                ? `${changedKegiatans.length} kegiatan diubah dan belum disimpan.`
                : "Semua angka sudah tersimpan."}
            </span>
            <div className="flex items-center gap-2">
              {changedKegiatans.length > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={saving}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Batalkan perubahan
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || changedKegiatans.length === 0}
                className="rounded-xl bg-[#005baa] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#004b8d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
