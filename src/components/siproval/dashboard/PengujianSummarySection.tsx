"use client";

// Rekap pengujian sampel (Masuk Lab, Diuji, MS, TMS) dari tab "Data detil pengujian" untuk dashboard Katim
// berfungsi Pengujian. Hak akses diperiksa di server (fungsi dari bbpo_auth); di sini hanya dipakai sebagai
// petunjuk agar Katim fungsi lain tidak memanggil endpoint ini.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import api from "@/utils/api";
import TmsDetailTable, { type TmsField, type TmsItem } from "../katim/table/components/TmsDetailTable";

const baseUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL_SIPROVAL || "http://localhost:8000";

type MetricKey = "masuk" | "diuji" | "ms" | "tms";

const METRIC_COLUMNS: ReadonlyArray<{ key: MetricKey; label: string }> = [
  { key: "masuk", label: "Masuk Lab" },
  { key: "diuji", label: "Diuji" },
  { key: "ms", label: "MS" },
  { key: "tms", label: "TMS" },
];

type MetricValue = { total: number | null; month: number | null };

type PengujianRow = {
  no: string;
  label: string;
  kind: "section" | "data" | "subtotal" | "total";
  values: Record<MetricKey, MetricValue>;
};

type PengujianGroup = {
  key: string;
  label: string;
  document: string;
  iksk_id: number | null;
  spreadsheet_id: number;
  tab_id: number;
  tab_title: string;
  has_month_columns: boolean;
  rows: PengujianRow[];
  /** Rincian produk TMS (diisi di Entry Data RHPK), Januari s.d. bulan terpilih, terbaru dulu */
  tms_details?: Array<{
    month: number | null;
    month_name: string | null;
    row_label: string;
    expected: number | null;
    items: TmsItem[];
  }>;
};

type PengujianSummary = {
  year: number;
  month: number;
  month_name: string;
  /** Asal sampel yang ditampilkan (disaring server), mis. "DIPA BBPOM Mataram" */
  origin_label?: string;
  tms_fields?: TmsField[];
  groups: PengujianGroup[];
};

/** Petunjuk dari profil login; server tetap menentukan. Profil tanpa data pegawai tetap mencoba (server menolak bila bukan). */
function mayHavePengujianAccess(user: any): boolean {
  const employee = user?.employee;
  if (!employee) return true;
  const fungsi = String(employee?.fungsi?.name || user?.fungsi?.name || "").toLowerCase();
  return fungsi.includes("pengujian") || Boolean(employee?.is_katim_pengujian);
}

const formatNumber = (value: number | null) =>
  value === null ? "-" : value.toLocaleString("id-ID", { maximumFractionDigits: 2 });

const titleCase = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();

interface PengujianSummarySectionProps {
  /** Nama bulan dari filter dashboard, mis. "NOVEMBER" */
  selectedMonth: string;
  /** Tautan ke tab sumber (Entry Data RHPK) */
  tabHref?: (group: PengujianGroup) => string;
}

export default function PengujianSummarySection({
  selectedMonth,
  tabHref,
}: PengujianSummarySectionProps) {
  const { user } = useSelector((state: RootState) => state.auth);
  const enabled = mayHavePengujianAccess(user);
  const year = new Date().getFullYear();

  const [summary, setSummary] = useState<PengujianSummary | null>(null);
  const [hidden, setHidden] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeKey, setActiveKey] = useState<string>("");

  useEffect(() => {
    if (!enabled || !user?.id) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const q = new URLSearchParams({
          user_id: String(user.id),
          year: String(year),
          month: selectedMonth,
        });
        const res = await api.get(`${baseUrl}/api/katim/pengujian-summary?${q.toString()}`);
        if (cancelled) return;
        const data: PengujianSummary | undefined = res.data?.data;
        setSummary(data || null);
        setHidden(false);
      } catch (err: any) {
        if (cancelled) return;
        const status = err?.response?.status;
        if (status === 403 || status === 401) {
          setHidden(true); // bukan fungsi Pengujian: bagian ini tidak ditampilkan
        } else {
          setErrorMsg("Rekap pengujian gagal dimuat. Muat ulang halaman untuk mencoba lagi.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [enabled, user?.id, year, selectedMonth]);

  const groups = summary?.groups || [];
  const activeGroup = useMemo(
    () => groups.find((g) => g.key === activeKey) || groups[0] || null,
    [groups, activeKey],
  );

  if (!enabled || hidden) return null;

  const monthTitle = titleCase(summary?.month_name || selectedMonth);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Rekap Pengujian Sampel</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {summary?.origin_label ? `Sampel ${summary.origin_label} · ` : ""}angka s.d. {monthTitle}{" "}
            {summary?.year || year}
            , tambahan bulan ini dalam kurung
          </p>
        </div>

        {groups.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter jenis sampel"
            className="inline-flex w-fit rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          >
            {groups.map((g) => {
              const active = activeGroup?.key === g.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveKey(g.key)}
                  className={`rounded-md px-4 py-1.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#005baa] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {loading && !summary ? (
        <p className="px-5 py-8 text-center text-xs text-slate-500">Memuat rekap pengujian…</p>
      ) : errorMsg ? (
        <p className="px-5 py-6 text-center text-xs font-medium text-red-700">{errorMsg}</p>
      ) : !activeGroup ? (
        <p className="px-5 py-8 text-center text-xs text-slate-500">
          Tab Data Detil Pengujian untuk tahun ini belum tersedia.
        </p>
      ) : (
        <>
          {!activeGroup.has_month_columns && (
            <p className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-900">
              Kolom bulan {monthTitle} tidak ditemukan di tab {activeGroup.tab_title}.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-5 py-2.5">Asal Sampel</th>
                  {METRIC_COLUMNS.map((m) => (
                    <th key={m.key} className="px-3 py-2.5 text-right">
                      {m.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeGroup.rows.map((row, idx) => {
                  const isSection = row.kind === "section";
                  const isTotal = row.kind === "total";
                  const isSubtotal = row.kind === "subtotal";
                  const label = `${row.no ? `${row.no}. ` : ""}${row.label}`;
                  const hasValues = METRIC_COLUMNS.some((m) => row.values[m.key]?.total !== null);
                  if (isSection && !hasValues) {
                    return (
                      <tr key={idx} className="bg-slate-50/70">
                        <td colSpan={METRIC_COLUMNS.length + 1} className="px-5 py-2 font-bold text-slate-800">
                          {label}
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr
                      key={idx}
                      className={
                        isTotal
                          ? "bg-[#005baa]/5 font-bold text-slate-900"
                          : isSubtotal
                            ? "font-semibold text-slate-800"
                            : "text-slate-700"
                      }
                    >
                      <td className={`py-2 pr-3 ${row.kind === "data" && !row.no ? "pl-8" : "pl-5"}`}>
                        {label}
                      </td>
                      {METRIC_COLUMNS.map((m) => {
                        const v = row.values[m.key];
                        return (
                          <td key={m.key} className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatNumber(v?.total ?? null)}
                            {v?.month !== null && v?.month !== undefined && (
                              <span className="ml-1 text-[10px] font-normal text-slate-400">
                                (+{formatNumber(v.month)})
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {(activeGroup.tms_details?.length ?? 0) > 0 && (
            <div className="space-y-4 border-t border-slate-100 px-5 py-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900">Rincian Produk TMS</h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  Hasil cek label produk TMS{summary?.origin_label ? ` sampel ${summary.origin_label}` : ""}, s.d.{" "}
                  {monthTitle}.
                </p>
              </div>
              {activeGroup.tms_details!.map((d) => (
                <div key={`${d.month}-${d.row_label}`}>
                  <p className="mb-1.5 text-xs font-bold text-slate-800">
                    {d.month_name ? titleCase(d.month_name) : "-"} · TMS {d.expected ?? 0}
                  </p>
                  <TmsDetailTable fields={summary?.tms_fields || []} items={d.items} expected={d.expected} compact />
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-5 py-2.5 text-[11px] text-slate-500">
            <span className="truncate">Sumber: {activeGroup.document}</span>
            {tabHref && (
              <Link href={tabHref(activeGroup)} className="shrink-0 font-semibold text-[#005baa] hover:underline">
                Buka tab &rarr;
              </Link>
            )}
          </div>
        </>
      )}
    </section>
  );
}
