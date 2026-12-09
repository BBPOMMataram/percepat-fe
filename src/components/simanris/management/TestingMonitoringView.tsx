"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Info, Loader2, RefreshCw, Search } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import { useSimanrisActor } from "../context/SimanrisActorContext";
import { ReadOnlyBanner, StatCard, formatDateWita, inputClass, secondaryButton } from "../proposal/shared";
import { NoticeBar, type Notice } from "./common";
import type { TestingMonitoringData } from "../types";

function progressTone(pct: number): string {
  if (pct >= 100) return "bg-emerald-500";
  if (pct >= 50) return "bg-[#005baa]";
  if (pct > 0) return "bg-amber-500";
  return "bg-slate-300";
}

export function TestingMonitoringView() {
  const { can } = useSimanrisActor();
  const canView = can("testing.monitor");

  const [data, setData] = useState<TestingMonitoringData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const [periodId, setPeriodId] = useState("");
  const [functionId, setFunctionId] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await simanrisApi.getTestingMonitoring({ period_id: periodId, function_id: functionId, search: debounced }));
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err, "Gagal memuat progres pengujian.") });
    } finally {
      setLoading(false);
    }
  }, [periodId, functionId, debounced]);

  useEffect(() => {
    if (canView) void load();
  }, [canView, load]);

  if (!canView) {
    return <ReadOnlyBanner>Menu Daftar Entry Data Pengujian hanya untuk PIC SIMANRIS.</ReadOnlyBanner>;
  }

  const totals = data?.totals;

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="max-w-3xl">
          <h2 className="text-base font-bold text-slate-900">Daftar Entry Data Pengujian</h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau progres pengujian aktivitas pengendalian per periode dan fungsi. Angka dihitung langsung dari data risiko dan
            status pengujian; halaman ini hanya untuk melihat.
          </p>
        </div>
        <button type="button" className={secondaryButton} onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Muat ulang
        </button>
      </section>

      <NoticeBar notice={notice} onClose={() => setNotice(null)} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Layak uji" value={totals?.total_eligible ?? 0} tone="slate" />
        <StatCard label="Belum dimulai" value={totals?.not_started ?? 0} tone="red" />
        <StatCard label="Draf" value={totals?.draft ?? 0} tone="amber" />
        <StatCard label="Selesai" value={totals?.completed ?? 0} tone="emerald" />
        <StatCard label="Penyelesaian" value={`${totals?.completion_percentage ?? 0}%`} />
      </div>

      {data && (
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <Info className="h-3.5 w-3.5" /> Kriteria layak uji: {data.eligibility_rule}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className={`${inputClass} pl-9`} placeholder="Cari fungsi atau periode…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className={`${inputClass} max-w-[220px]`} value={periodId} onChange={(e) => setPeriodId(e.target.value)} aria-label="Filter periode">
          <option value="">Semua periode</option>
          {data?.filters.periods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.period_name}
            </option>
          ))}
        </select>
        <select className={`${inputClass} max-w-[220px]`} value={functionId} onChange={(e) => setFunctionId(e.target.value)} aria-label="Filter fungsi">
          <option value="">Semua fungsi</option>
          {data?.filters.functions.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat progres…
          </div>
        ) : (data?.rows.length ?? 0) === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada risiko layak uji. Pastikan dataset Excel periode sudah diunggah dan diaktifkan di menu Data Excel.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Tahun</th>
                  <th className="px-4 py-3">Semester</th>
                  <th className="px-4 py-3">Fungsi</th>
                  <th className="px-4 py-3 text-right">Layak uji</th>
                  <th className="px-4 py-3 text-right">Belum</th>
                  <th className="px-4 py-3 text-right">Draf</th>
                  <th className="px-4 py-3 text-right">Selesai</th>
                  <th className="px-4 py-3">Progres</th>
                  <th className="px-4 py-3">Terakhir diperbarui</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.rows.map((r) => (
                  <tr key={`${r.period_id}-${r.function_id ?? "x"}`}>
                    <td className="px-4 py-3 text-slate-700">{r.year}</td>
                    <td className="px-4 py-3 text-slate-700">{r.semester === 1 ? "I" : r.semester === 2 ? "II" : r.semester}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{r.function_name}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{r.total_eligible}</td>
                    <td className="px-4 py-3 text-right text-red-600">{r.not_started}</td>
                    <td className="px-4 py-3 text-right text-amber-700">{r.draft}</td>
                    <td className="px-4 py-3 text-right text-emerald-700">{r.completed}</td>
                    <td className="min-w-[160px] px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${progressTone(r.completion_percentage)}`} style={{ width: `${Math.min(100, r.completion_percentage)}%` }} />
                        </div>
                        <span className="w-12 text-right text-xs font-semibold text-slate-700">{r.completion_percentage}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{r.last_updated ? `${formatDateWita(r.last_updated, true)} WITA` : "-"}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/simanris/entry-pengujian?period_id=${r.period_id}${r.function_id ? `&function_id=${r.function_id}` : ""}`}
                        className={`${secondaryButton} text-xs`}
                      >
                        <Eye className="h-3.5 w-3.5" /> Lihat
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
