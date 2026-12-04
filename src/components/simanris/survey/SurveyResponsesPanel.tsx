"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Info, Loader2, Search, User } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import type { SurveyAnonymousResponse, SurveyCampaignSummary, SurveyResponsesData } from "../types";
import { SuppressedNotice, SurveyFilters } from "./SurveyResultsPanel";

/**
 * Daftar respons survei untuk PIC SIMANRIS / Admin MR / Pimpinan.
 * Nama pengisi SELALU tampil sebagai "Anonim #n" — backend tidak pernah mengirim identitas.
 */
export function SurveyResponsesPanel({
  campaign,
  functionOptions,
  tenureOptions,
}: {
  campaign: SurveyCampaignSummary;
  functionOptions: string[];
  tenureOptions: string[];
}) {
  const [filters, setFilters] = useState<{ function_label?: string; tenure_category?: string }>({});
  const [data, setData] = useState<SurveyResponsesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SurveyAnonymousResponse | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setSelected(null);
    simanrisApi
      .getSurveyResponses(campaign.id, filters)
      .then((d) => active && setData(d))
      .catch((err) => active && setError(extractApiErrorMessage(err, "Gagal memuat daftar respons.")))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [campaign.id, filters]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data?.items ?? [];
    return (data?.items ?? []).filter((it) =>
      it.answers.some((a) => (a.answer ?? "").toLowerCase().includes(q) || (a.other_text ?? "").toLowerCase().includes(q)),
    );
  }, [data, query]);

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-[#004281]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Semua responden ditampilkan sebagai <b>Anonim</b>. Urutan daftar diacak (bukan urutan waktu pengisian), tanggal
          ditampilkan tanpa jam, dan fungsi atau masa kerja dari kelompok yang berisi kurang dari 3 orang disamarkan.
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SurveyFilters functionOptions={functionOptions} tenureOptions={tenureOptions} value={filters} onChange={setFilters} />
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari isi jawaban"
            className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-[#005baa] focus:outline-none"
          />
        </div>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#005baa]" /> Memuat daftar respons...
        </div>
      )}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {!loading && data && (data.suppressed ? (
        <SuppressedNotice message={data.message} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Responden</th>
                  <th className="px-3 py-2">Fungsi</th>
                  <th className="px-3 py-2">Masa Kerja</th>
                  <th className="px-3 py-2">Tanggal</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it) => (
                  <tr
                    key={it.label}
                    onClick={() => setSelected(it)}
                    className={`cursor-pointer hover:bg-slate-50 ${selected?.label === it.label ? "bg-blue-50/60" : ""}`}
                  >
                    <td className="px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-900">
                        <User className="h-3.5 w-3.5 text-slate-400" /> {it.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-600">{it.function_label}</td>
                    <td className="px-3 py-2 text-xs text-slate-600">{it.tenure_category}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{it.submitted_date ?? "-"}</td>
                    <td className="px-3 py-2 text-right">
                      <ChevronRight className="inline h-4 w-4 text-slate-400" />
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-xs text-slate-500">
                      Tidak ada respons yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <p className="border-t border-slate-100 px-3 py-2 text-[11px] text-slate-500">
              {items.length} dari {data.total_responses} respons
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            {selected ? (
              <>
                <p className="text-sm font-bold text-slate-900">{selected.label}</p>
                <p className="text-xs text-slate-500">
                  {selected.function_label} · {selected.tenure_category}
                </p>
                <ol className="mt-3 space-y-3">
                  {selected.answers.map((a) => (
                    <li key={a.number} className="text-sm">
                      <p className="text-slate-600">
                        {a.number}. {a.question}
                      </p>
                      <p className="mt-0.5 font-medium text-slate-900">{a.answer ?? "-"}</p>
                      {a.other_text && <p className="text-xs text-slate-600">Lainnya: {a.other_text}</p>}
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="py-10 text-center text-xs text-slate-500">Pilih salah satu responden untuk melihat jawabannya.</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
