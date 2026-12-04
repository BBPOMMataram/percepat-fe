"use client";

import { useEffect, useState } from "react";
import { Download, Filter, Info, Loader2, Lock } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import type { SurveyCampaignSummary, SurveyCountItem, SurveyResultsData } from "../types";

/** Batang horizontal sederhana: label, persentase, jumlah. */
export function StatBars({ items, accent = "#005baa" }: { items: SurveyCountItem[]; accent?: string }) {
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={it.label}>
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-slate-700">{it.label}</span>
            <span className="shrink-0 font-semibold text-slate-900">
              {it.percentage.toFixed(2)}% <span className="font-normal text-slate-500">({it.count})</span>
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full" style={{ width: `${Math.min(100, it.percentage)}%`, backgroundColor: accent }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SurveyFilters({
  functionOptions,
  tenureOptions,
  value,
  onChange,
}: {
  functionOptions: string[];
  tenureOptions: string[];
  value: { function_label?: string; tenure_category?: string };
  onChange: (v: { function_label?: string; tenure_category?: string }) => void;
}) {
  const cls = "rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#005baa] focus:outline-none";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Filter className="h-3.5 w-3.5 text-slate-500" />
      <select
        value={value.function_label ?? ""}
        onChange={(e) => onChange({ ...value, function_label: e.target.value || undefined })}
        className={cls}
      >
        <option value="">Semua fungsi</option>
        {functionOptions.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      <select
        value={value.tenure_category ?? ""}
        onChange={(e) => onChange({ ...value, tenure_category: e.target.value || undefined })}
        className={cls}
      >
        <option value="">Semua masa kerja</option>
        {tenureOptions.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

export function SuppressedNotice({ message }: { message?: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      <Lock className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message || "Data belum ditampilkan untuk menjaga kerahasiaan responden."}</span>
    </div>
  );
}

export function SurveyResultsPanel({
  campaign,
  functionOptions,
  tenureOptions,
}: {
  campaign: SurveyCampaignSummary;
  functionOptions: string[];
  tenureOptions: string[];
}) {
  const [filters, setFilters] = useState<{ function_label?: string; tenure_category?: string }>({});
  const [data, setData] = useState<SurveyResultsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    simanrisApi
      .getSurveyResults(campaign.id, filters)
      .then((d) => active && setData(d))
      .catch((err) => active && setError(extractApiErrorMessage(err, "Gagal memuat hasil survei.")))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [campaign.id, filters]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await simanrisApi.downloadSurveyExcel(campaign.id, campaign.year);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal mengunduh Excel hasil survei."));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SurveyFilters functionOptions={functionOptions} tenureOptions={tenureOptions} value={filters} onChange={setFilters} />
        <button
          type="button"
          disabled={exporting || !data || data.suppressed}
          onClick={() => void handleExport()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Ekspor Excel
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#005baa]" /> Menghitung hasil...
        </div>
      )}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {!loading && data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Responden</p>
              <p className="mt-1 text-2xl font-bold text-[#004281]">{data.total_responses}</p>
            </div>
            {data.likert && (
              <>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Rata-rata skor</p>
                  <p className="mt-1 text-2xl font-bold text-[#004281]">{data.likert.overall_mean.toFixed(2)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Indeks pemahaman</p>
                  <p className="mt-1 text-2xl font-bold text-[#004281]">{data.likert.index_percentage.toFixed(2)}%</p>
                </div>
              </>
            )}
          </div>

          {data.suppressed ? (
            <SuppressedNotice message={data.message} />
          ) : (
            <>
              {(data.aspects?.length ?? 0) > 0 && (
                <section>
                  <h3 className="mb-2 text-sm font-bold text-slate-900">Rekapitulasi 5 Aspek Utama</h3>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {data.aspects!.map((a) => (
                      <div key={a.key} className="rounded-xl border border-slate-200 bg-white p-4">
                        <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                        <p className="mb-3 text-[11px] text-slate-500">
                          Soal no. {a.question_number} · {a.answered} jawaban
                        </p>
                        <StatBars items={a.buckets} />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="mb-3 text-sm font-semibold text-slate-900">Responden per Fungsi</p>
                  <StatBars items={data.respondents_by_function ?? []} accent="#004281" />
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="mb-3 text-sm font-semibold text-slate-900">Responden per Masa Kerja</p>
                  <StatBars items={data.respondents_by_tenure ?? []} accent="#004281" />
                </div>
              </section>

              {data.likert && (
                <section className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="mb-3 text-sm font-semibold text-slate-900">Rata-rata per Bagian (skala 1–5)</p>
                  <StatBars
                    items={data.likert.sections.map((s) => ({
                      label: `${s.code}. ${s.title} — ${s.mean.toFixed(2)}`,
                      count: 0,
                      percentage: (s.mean / 5) * 100,
                    }))}
                  />
                </section>
              )}

              {data.kendala && (
                <section className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="mb-3 text-sm font-semibold text-slate-900">Kendala Utama (soal no. {data.kendala.question_number})</p>
                  <StatBars items={data.kendala.options} accent="#d97706" />
                  {data.kendala.other_texts.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-semibold text-slate-700">Kendala lainnya:</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-slate-600">
                        {data.kendala.other_texts.map((t, i) => (
                          <li key={i}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}

              <section>
                <h3 className="mb-2 text-sm font-bold text-slate-900">Distribusi Jawaban per Pertanyaan</h3>
                <div className="space-y-3">
                  {(data.questions ?? [])
                    .filter((q) => q.type !== "textarea")
                    .map((q) => (
                      <details key={q.id} className="rounded-xl border border-slate-200 bg-white p-4">
                        <summary className="cursor-pointer text-sm font-medium text-slate-900">
                          {q.number}. {q.text}
                          <span className="ml-1 text-xs font-normal text-slate-500">
                            ({q.answered} jawaban{q.mean !== null ? ` · rata-rata ${q.mean.toFixed(2)}` : ""})
                          </span>
                        </summary>
                        <div className="mt-3">
                          <StatBars items={q.options} />
                        </div>
                      </details>
                    ))}
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-semibold text-slate-900">Masukan & Saran Pegawai ({data.suggestions?.length ?? 0})</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                  <Info className="h-3 w-3" /> Ditampilkan tanpa nama; fungsi dari kelompok kecil disamarkan.
                </p>
                <ul className="mt-3 space-y-2">
                  {(data.suggestions ?? []).map((s, i) => (
                    <li key={i} className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-800">
                      <span className="mr-2 inline-flex rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                        {s.function_label}
                      </span>
                      {s.text}
                    </li>
                  ))}
                  {(data.suggestions ?? []).length === 0 && <li className="text-xs text-slate-500">Belum ada saran.</li>}
                </ul>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
