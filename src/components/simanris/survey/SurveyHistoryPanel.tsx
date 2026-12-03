"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ClipboardCheck, Eye, History, Loader2, Lock } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import type { SurveyHistoryItem, SurveyMyResponse } from "../types";
import { SurveyStatusBadge } from "./SurveyManagePanel";

/** "2026-12-03" → "3 Desember 2026" (tanpa geser zona waktu). */
function formatDate(value: string | null): string {
  if (!value) return "-";
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return value;
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * Riwayat Isian Saya: daftar survei yang sudah diisi pegawai yang sedang login
 * (satu baris per periode) dan tampilan jawaban hanya-baca.
 * Data diambil berdasarkan sesi login di server — tidak ada ID pegawai yang dikirim dari sini.
 */
export function SurveyHistoryPanel({
  initialCampaignId,
  onGoFill,
}: {
  initialCampaignId?: number | null;
  onGoFill?: () => void;
}) {
  const [items, setItems] = useState<SurveyHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(initialCampaignId ?? null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await simanrisApi.getMySurveyHistory());
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal memuat riwayat isian survei."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setOpenId(initialCampaignId ?? null);
  }, [initialCampaignId]);

  if (openId) {
    return <MyResponseDetail campaignId={openId} onBack={() => setOpenId(null)} />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#005baa]" /> Memuat riwayat...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-1.5 rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-800">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Halaman ini hanya menampilkan jawaban Anda sendiri dan tidak dapat dilihat oleh PIC atau pengguna lain.
      </p>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {!error && items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <History className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800">Belum ada riwayat isian survei</p>
          <p className="mt-1 text-xs text-slate-500">Survei yang sudah Anda kirim akan muncul di sini.</p>
          {onGoFill && (
            <button
              type="button"
              onClick={onGoFill}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#005baa] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004281]"
            >
              <ClipboardCheck className="h-4 w-4" />
              Isi Survei
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5">No</th>
                <th className="px-4 py-2.5">Periode</th>
                <th className="px-4 py-2.5">Survei</th>
                <th className="px-4 py-2.5">Tanggal Isi</th>
                <th className="px-4 py-2.5">Fungsi / Unit</th>
                <th className="px-4 py-2.5">Masa Kerja</th>
                <th className="px-4 py-2.5 text-center">Terjawab</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <tr key={item.campaign_id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-slate-500">{idx + 1}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{item.year}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{item.title}</p>
                    <div className="mt-1">
                      <SurveyStatusBadge status={item.campaign_status} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-700">{formatDate(item.submitted_date)}</td>
                  <td className="px-4 py-3 text-slate-700">{item.function_label ?? "-"}</td>
                  <td className="px-4 py-3 text-slate-700">{item.tenure_category ?? "-"}</td>
                  <td className="px-4 py-3 text-center text-slate-700">
                    {item.answered_count}/{item.question_count}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setOpenId(item.campaign_id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#005baa] hover:bg-blue-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Lihat Jawaban
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function MyResponseDetail({ campaignId, onBack }: { campaignId: number; onBack: () => void }) {
  const [data, setData] = useState<SurveyMyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    simanrisApi
      .getMySurveyResponse(campaignId)
      .then((d) => active && setData(d))
      .catch((err) => active && setError(extractApiErrorMessage(err, "Gagal memuat jawaban Anda.")));
    return () => {
      active = false;
    };
  }, [campaignId]);

  const backButton = (
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      Kembali ke riwayat
    </button>
  );

  if (error) {
    return (
      <div className="space-y-3">
        {backButton}
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#005baa]" /> Memuat jawaban...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {backButton}

      <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-bold text-[#004281]">{data.title}</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            <Lock className="h-3 w-3" /> Hanya-baca
          </span>
        </div>
        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <Info label="Periode" value={String(data.year)} />
          <Info label="Tanggal isi" value={formatDate(data.submitted_date)} />
          <Info label="Fungsi / Unit" value={data.function_label ?? "-"} />
          <Info label="Masa kerja" value={data.tenure_category ?? "-"} />
          {data.position && <Info label="Jabatan" value={data.position} />}
        </dl>
      </section>

      {data.sections.map((section) => (
        <section key={section.code} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900">
            {section.code}. {section.title}
          </h3>
          <ol className="mt-3 space-y-4">
            {section.questions.map((q) => (
              <li key={q.number}>
                <p className="text-sm font-medium text-slate-900">
                  {q.number}. {q.text}
                </p>
                {q.answer_label ? (
                  <p
                    className={`mt-1.5 rounded-lg border px-3 py-2 text-sm ${
                      q.type === "textarea"
                        ? "whitespace-pre-line border-slate-200 bg-slate-50 text-slate-800"
                        : "border-[#005baa]/30 bg-blue-50 font-medium text-[#004281]"
                    }`}
                  >
                    {q.type === "likert_5" && q.answer_value ? `${q.answer_value} — ${q.answer_label}` : q.answer_label}
                    {q.other_text && <span className="mt-0.5 block text-xs font-normal text-slate-600">Lainnya: {q.other_text}</span>}
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs italic text-slate-400">Tidak dijawab</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-slate-900">{value}</dd>
    </div>
  );
}
