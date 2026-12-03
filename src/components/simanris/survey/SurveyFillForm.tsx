"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Eye, History, Info, Loader2, Lock, Save } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import type { SurveyAnswerInput, SurveyCampaignDetail } from "../types";

interface AnswerState {
  value?: string;
  other_text?: string;
  text?: string;
}

/** Ambil pesan validasi per field dari respons 422 Laravel. */
function extractFieldErrors(err: unknown): Record<string, string> {
  const errors = (err as { response?: { data?: { errors?: Record<string, string[] | string> } } })?.response?.data
    ?.errors;
  if (!errors) return {};
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(errors)) {
    out[key] = Array.isArray(val) ? val[0] : String(val);
  }
  return out;
}

export function SurveyFillForm({
  campaignId,
  onSubmitted,
  onViewHistory,
}: {
  campaignId: number;
  onSubmitted: () => void;
  /** Buka tab Riwayat Isian Saya; bila campaignId diisi, langsung tampilkan jawaban kampanye itu. */
  onViewHistory?: (campaignId?: number) => void;
}) {
  const [detail, setDetail] = useState<SurveyCampaignDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [functionLabel, setFunctionLabel] = useState("");
  const [tenure, setTenure] = useState("");
  const [position, setPosition] = useState("");
  const [answers, setAnswers] = useState<Record<number, AnswerState>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setDone(false);
    setConfirming(false);
    setAnswers({});
    simanrisApi
      .getSurvey(campaignId)
      .then((d) => {
        if (!active) return;
        setDetail(d);
        setFunctionLabel(d.prefill.function_label ?? "");
        setTenure("");
        setPosition("");
      })
      .catch((err) => active && setLoadError(extractApiErrorMessage(err, "Gagal memuat survei.")))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [campaignId]);

  const allQuestions = useMemo(() => detail?.sections.flatMap((s) => s.questions) ?? [], [detail]);
  const requiredCount = allQuestions.filter((q) => q.is_required).length;
  const answeredRequired = allQuestions.filter((q) => {
    if (!q.is_required) return false;
    const a = answers[q.id];
    if (q.type === "textarea") return Boolean(a?.text?.trim());
    if (!a?.value) return false;
    return a.value !== "other" || Boolean(a.other_text?.trim());
  }).length;

  const setAnswer = (questionId: number, patch: AnswerState) =>
    setAnswers((prev) => ({ ...prev, [questionId]: { ...prev[questionId], ...patch } }));

  const handleSubmit = async () => {
    if (!detail) return;
    setConfirming(false);
    setSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});
    const payload: SurveyAnswerInput[] = allQuestions
      .map((q) => {
        const a = answers[q.id] ?? {};
        return q.type === "textarea"
          ? { question_id: q.id, text: a.text?.trim() || undefined }
          : { question_id: q.id, value: a.value, other_text: a.value === "other" ? a.other_text?.trim() : undefined };
      })
      .filter((a) => a.value || a.text);
    try {
      await simanrisApi.submitSurvey(detail.id, {
        function_label: functionLabel,
        tenure_category: tenure,
        position: position || undefined,
        answers: payload,
      });
      setDone(true);
      onSubmitted();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setSubmitError(extractApiErrorMessage(err, "Gagal mengirim jawaban survei."));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#005baa]" /> Memuat survei...
      </div>
    );
  }
  if (loadError || !detail) {
    return <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{loadError}</div>;
  }

  if (done || detail.has_submitted) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h2 className="mt-3 text-base font-bold text-slate-900">Terima kasih, Anda sudah mengisi survei ini</h2>
        <p className="mt-1 text-sm text-slate-600">
          Jawaban Anda tersimpan secara anonim. Nama dan NIP tidak disimpan bersama jawaban, dan PIC hanya melihat
          &ldquo;Anonim #n&rdquo;. Hanya Anda yang dapat membuka kembali jawaban ini.
        </p>
        {onViewHistory && (
          <button
            type="button"
            onClick={() => onViewHistory(detail.id)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Eye className="h-4 w-4" />
            Lihat Jawaban Saya
          </button>
        )}
      </div>
    );
  }

  if (detail.has_submitted_in_period) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h2 className="mt-3 text-base font-bold text-slate-900">Anda sudah mengisi survei periode {detail.year}</h2>
        <p className="mt-1 text-sm text-slate-600">Survei manajemen risiko cukup diisi sekali untuk setiap periode.</p>
        {onViewHistory && (
          <button
            type="button"
            onClick={() => onViewHistory()}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <History className="h-4 w-4" />
            Lihat Riwayat Isian
          </button>
        )}
      </div>
    );
  }

  if (!detail.is_accepting_responses) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <Lock className="mx-auto h-8 w-8 text-slate-400" />
        <h2 className="mt-3 text-base font-bold text-slate-900">Survei sedang tidak menerima jawaban</h2>
        <p className="mt-1 text-sm text-slate-600">Silakan tunggu periode pengisian dibuka oleh Tim Manajemen Risiko.</p>
      </div>
    );
  }

  const identity = detail.identity_config;
  const selectClass =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#005baa] focus:outline-none focus:ring-2 focus:ring-[#005baa]/20";

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4">
        <h2 className="text-base font-bold text-[#004281]">{detail.title}</h2>
        {detail.instructions && <p className="mt-1.5 text-sm text-slate-700">{detail.instructions}</p>}
        <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-600">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#005baa]" />
          Survei ini anonim: nama dan NIP tidak disimpan bersama jawaban, dan PIC hanya melihat &ldquo;Anonim #n&rdquo;.
          Survei cukup diisi sekali per periode dan jawaban tidak dapat diubah setelah dikirim. Anda dapat melihatnya kembali di
          tab Riwayat Isian Saya.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <h3 className="text-sm font-bold text-slate-900">A. Identitas Responden</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block text-xs font-semibold text-slate-700">
            Fungsi Kerja / Unit
            <select value={functionLabel} onChange={(e) => setFunctionLabel(e.target.value)} className={`mt-1 ${selectClass}`}>
              <option value="">Pilih fungsi</option>
              {identity.function_options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            {fieldErrors.function_label && <span className="mt-1 block font-normal text-red-600">{fieldErrors.function_label}</span>}
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Masa Kerja
            <select value={tenure} onChange={(e) => setTenure(e.target.value)} className={`mt-1 ${selectClass}`}>
              <option value="">Pilih masa kerja</option>
              {identity.tenure_options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            {fieldErrors.tenure_category && <span className="mt-1 block font-normal text-red-600">{fieldErrors.tenure_category}</span>}
          </label>
          {identity.position_options && (
            <label className="block text-xs font-semibold text-slate-700">
              Jabatan
              <select value={position} onChange={(e) => setPosition(e.target.value)} className={`mt-1 ${selectClass}`}>
                <option value="">Pilih jabatan</option>
                {identity.position_options.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              {fieldErrors.position && <span className="mt-1 block font-normal text-red-600">{fieldErrors.position}</span>}
            </label>
          )}
        </div>
      </section>

      {detail.sections.map((section) => (
        <section key={section.code} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-900">
            {section.code}. {section.title}
          </h3>
          <ol className="mt-3 space-y-5">
            {section.questions.map((q) => {
              const a = answers[q.id] ?? {};
              const err = fieldErrors[`answers.${q.number}`];
              return (
                <li key={q.id}>
                  <p className="text-sm font-medium text-slate-900">
                    {q.number}. {q.text}
                    {q.is_required ? <span className="text-red-500"> *</span> : <span className="text-xs text-slate-400"> (opsional)</span>}
                  </p>
                  {q.type === "textarea" ? (
                    <textarea
                      rows={4}
                      maxLength={5000}
                      value={a.text ?? ""}
                      onChange={(e) => setAnswer(q.id, { text: e.target.value })}
                      placeholder="Tuliskan masukan Anda..."
                      className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#005baa] focus:outline-none focus:ring-2 focus:ring-[#005baa]/20"
                    />
                  ) : (
                    <div className={`mt-2 grid gap-1.5 ${q.type === "likert_5" ? "sm:grid-cols-5" : ""}`}>
                      {q.options.map((o) => (
                        <label
                          key={o.value}
                          className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm ${
                            a.value === o.value ? "border-[#005baa] bg-blue-50 text-[#004281]" : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            value={o.value}
                            checked={a.value === o.value}
                            onChange={() => setAnswer(q.id, { value: o.value })}
                            className="mt-0.5 accent-[#005baa]"
                          />
                          <span>{q.type === "likert_5" ? `${o.value} — ${o.label}` : o.label}</span>
                        </label>
                      ))}
                      {q.type === "single_choice_other" && a.value === "other" && (
                        <input
                          type="text"
                          maxLength={1000}
                          value={a.other_text ?? ""}
                          onChange={(e) => setAnswer(q.id, { other_text: e.target.value })}
                          placeholder="Sebutkan kendala lainnya"
                          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#005baa] focus:outline-none"
                        />
                      )}
                    </div>
                  )}
                  {err && <p className="mt-1 text-xs text-red-600">{err}</p>}
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur-xs">
        <p className="text-xs text-slate-600">
          Terjawab <span className="font-semibold text-slate-900">{answeredRequired}</span> dari {requiredCount} soal wajib
        </p>
        <div className="flex items-center gap-3">
          {submitError && <p className="max-w-md text-xs text-red-600">{submitError}</p>}
          {confirming ? (
            <>
              <p className="text-xs font-medium text-amber-700">Jawaban tidak dapat diubah setelah dikirim. Kirim sekarang?</p>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Periksa lagi
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#005baa] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004281] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Ya, Kirim
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={submitting || !functionLabel || !tenure}
              onClick={() => setConfirming(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#005baa] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004281] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Kirim Jawaban
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
