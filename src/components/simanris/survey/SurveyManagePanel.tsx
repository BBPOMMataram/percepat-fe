"use client";

import { useState } from "react";
import { CalendarClock, Loader2, Lock, RefreshCw, Rocket, Sparkles } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import { useConfirm } from "../shared/ConfirmDialog";
import { Modal, formatDateWita, inputClass, primaryButton, secondaryButton } from "../proposal/shared";
import type { SurveyCampaignSummary, SurveyStatus, SurveyTemplateType } from "../types";

/** ISO → "YYYY-MM-DD" menurut kalender WITA (untuk input tanggal). */
function toDateWita(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Makassar", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

const STATUS_LABEL: Record<SurveyStatus, string> = {
  draft: "Draf",
  open: "Dibuka",
  closed: "Ditutup",
};

export function SurveyStatusBadge({ status }: { status: SurveyStatus }) {
  const cls =
    status === "open"
      ? "bg-emerald-100 text-emerald-800"
      : status === "draft"
        ? "bg-slate-200 text-slate-700"
        : "bg-amber-100 text-amber-800";
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{STATUS_LABEL[status]}</span>;
}

export function SurveyManagePanel({
  campaigns,
  onChanged,
}: {
  campaigns: SurveyCampaignSummary[];
  onChanged: () => void;
}) {
  const [templateType, setTemplateType] = useState<SurveyTemplateType>("perka_267_2020");
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const confirmAction = useConfirm();
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<SurveyCampaignSummary | null>(null);

  const handleCreate = async () => {
    if (!endsAt) {
      setNotice({ type: "error", text: "Deadline pengisian survei wajib diisi." });
      return;
    }
    const ok = await confirmAction({
      action: "create",
      entity: "kampanye Survei MR",
      target: title.trim() || undefined,
      details: [
        { label: "Tahun", value: year },
        { label: "Template", value: templateType === "likert_5" ? "Skala Likert 1–5" : "Perka BPOM 267/2020" },
        { label: "Mulai", value: startsAt ? formatDateWita(`${startsAt}T00:00:00+08:00`) : "Saat dibuka" },
        { label: "Deadline", value: `${formatDateWita(`${endsAt}T23:59:00+08:00`)} 23.59 WITA` },
      ],
      message: "Kampanye dibuat sebagai draf dan belum dapat diisi pegawai sampai dibuka.",
    });
    if (!ok) return;
    setCreating(true);
    setNotice(null);
    try {
      await simanrisApi.createSurvey({
        template_type: templateType,
        year,
        title: title.trim() || undefined,
        starts_at: startsAt || undefined,
        ends_at: endsAt,
      });
      setNotice({ type: "success", text: "Kampanye dibuat sebagai draf. Klik Buka agar pegawai dapat mengisi." });
      setTitle("");
      setStartsAt("");
      setEndsAt("");
      onChanged();
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err, "Gagal membuat kampanye.") });
    } finally {
      setCreating(false);
    }
  };

  const changeStatus = async (c: SurveyCampaignSummary, status: SurveyStatus) => {
    const ok = await confirmAction(
      status === "closed"
        ? { action: "danger", title: "Tutup kampanye survei?", target: c.title, message: `"${c.title}" akan ditutup. Pegawai tidak dapat mengisi lagi.`, confirmLabel: "Ya, tutup" }
        : { action: "status", title: "Buka kampanye survei?", target: c.title, message: `"${c.title}" akan dibuka sehingga pegawai dapat mulai mengisi.`, confirmLabel: "Ya, buka" },
    );
    if (!ok) return;
    setBusyId(c.id);
    setNotice(null);
    try {
      await simanrisApi.updateSurveyStatus(c.id, status);
      onChanged();
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#005baa] focus:outline-none focus:ring-2 focus:ring-[#005baa]/20";

  return (
    <div className="space-y-4">
      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Sparkles className="h-4 w-4 text-[#005baa]" /> Buat Kampanye Survei
        </h3>
        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <label className="block text-xs font-semibold text-slate-700 xl:col-span-2">
            Instrumen
            <select value={templateType} onChange={(e) => setTemplateType(e.target.value as SurveyTemplateType)} className={`mt-1 ${inputCls}`}>
              <option value="perka_267_2020">Resmi 2025 — Perka BPOM 267/2020 (22 soal)</option>
              <option value="likert_5">Skala Likert 1–5 — referensi 2024 (23 pernyataan)</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Tahun
            <input type="number" min={2020} max={2100} value={year} onChange={(e) => setYear(Number(e.target.value))} className={`mt-1 ${inputCls}`} />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Mulai (opsional)
            <input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={`mt-1 ${inputCls}`} />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Deadline <span className="text-red-500">*</span>
            <input
              type="date"
              required
              min={toDateWita(new Date().toISOString())}
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className={`mt-1 ${inputCls}`}
            />
            <span className="mt-0.5 block text-[11px] font-normal text-slate-500">s.d. pukul 23.59 WITA</span>
          </label>
          <label className="block text-xs font-semibold text-slate-700 md:col-span-2 xl:col-span-4">
            Judul (opsional)
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Kosongkan untuk memakai judul bawaan instrumen"
              className={`mt-1 ${inputCls}`}
            />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreate()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#005baa] px-3 py-2 text-sm font-semibold text-white hover:bg-[#004281] disabled:opacity-50"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Buat Draf
            </button>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-2">Kampanye</th>
              <th className="px-4 py-2">Deadline</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Responden</th>
              <th className="px-4 py-2 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-2.5">
                  <p className="font-medium text-slate-900">{c.title}</p>
                  <p className="text-xs text-slate-500">
                    {c.template_type === "likert_5" ? "Likert 1–5" : "Instrumen resmi 2025"}
                  </p>
                </td>
                <td className="px-4 py-2.5 text-xs text-slate-700">
                  {c.ends_at ? (
                    <>
                      <span className={`font-semibold ${new Date(c.ends_at).getTime() < Date.now() ? "text-red-600" : "text-slate-900"}`}>
                        {formatDateWita(c.ends_at, true)}
                      </span>
                      {c.starts_at && <span className="block text-slate-500">mulai {formatDateWita(c.starts_at)}</span>}
                    </>
                  ) : (
                    <span className="font-semibold text-amber-700">Belum diatur</span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <SurveyStatusBadge status={c.status} />
                </td>
                <td className="px-4 py-2.5 text-slate-700">{c.response_count}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => setScheduleTarget(c)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <CalendarClock className="h-3 w-3" /> Deadline
                    </button>
                    {c.status !== "open" && (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void changeStatus(c, "open")}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#04a451] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {c.status === "closed" ? <RefreshCw className="h-3 w-3" /> : <Rocket className="h-3 w-3" />}
                        {c.status === "closed" ? "Buka Kembali" : "Buka"}
                      </button>
                    )}
                    {c.status === "open" && (
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => void changeStatus(c, "closed")}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                      >
                        <Lock className="h-3 w-3" /> Tutup
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {scheduleTarget && (
        <ScheduleModal
          campaign={scheduleTarget}
          onClose={() => setScheduleTarget(null)}
          onSaved={() => {
            setScheduleTarget(null);
            setNotice({ type: "success", text: "Deadline survei diperbarui." });
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function ScheduleModal({
  campaign,
  onClose,
  onSaved,
}: {
  campaign: SurveyCampaignSummary;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [startsAt, setStartsAt] = useState(toDateWita(campaign.starts_at));
  const [endsAt, setEndsAt] = useState(toDateWita(campaign.ends_at));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmAction = useConfirm();

  const submit = async () => {
    if (!endsAt) {
      setError("Deadline wajib diisi.");
      return;
    }
    const ok = await confirmAction({
      action: "update",
      entity: "deadline survei",
      target: campaign.title,
      details: [{ label: "Deadline baru", value: `${formatDateWita(`${endsAt}T23:59:00+08:00`)} 23.59 WITA` }],
    });
    if (!ok) return;
    setSaving(true);
    setError(null);
    try {
      await simanrisApi.updateSurveySchedule(campaign.id, { starts_at: startsAt || undefined, ends_at: endsAt });
      onSaved();
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal menyimpan deadline."));
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Atur deadline survei"
      subtitle={campaign.title}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Batal
          </button>
          <button type="button" onClick={() => void submit()} disabled={saving} className={primaryButton}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Simpan
          </button>
        </>
      }
    >
      {error && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-slate-700">
          Mulai
          <input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className={`mt-1 ${inputClass}`} />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Deadline <span className="text-red-500">*</span>
          <input type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className={`mt-1 ${inputClass}`} />
          <span className="mt-0.5 block text-[11px] font-normal text-slate-500">s.d. pukul 23.59 WITA</span>
        </label>
      </div>
    </Modal>
  );
}
