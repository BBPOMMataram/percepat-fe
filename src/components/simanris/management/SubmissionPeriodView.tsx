"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Info, Loader2, Lock, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import { useConfirm } from "../shared/ConfirmDialog";
import { useSimanrisActor } from "../context/SimanrisActorContext";
import {
  FieldError,
  Modal,
  ReadOnlyBanner,
  StatCard,
  extractFieldErrors,
  formatDateWita,
  inputClass,
  primaryButton,
  secondaryButton,
} from "../proposal/shared";
import { NoticeBar, type Notice } from "./common";
import type {
  PeriodItem,
  SubmissionPeriodItem,
  SubmissionPeriodPayload,
  SubmissionType,
} from "../types";
import { SUBMISSION_STATE_STYLES } from "../types";

/** Survei MR tidak lagi di sini: deadline survei diatur langsung di kampanye survei. */
const TYPE_OPTIONS: { value: SubmissionType; label: string }[] = [
  { value: "risk_proposal", label: "Usulan Risiko" },
  { value: "manris_proposal", label: "Usulan Manris" },
];

/** ISO dengan offset +08:00 → nilai input datetime-local (WITA). */
function toLocalInput(iso: string | null | undefined): string {
  return iso ? iso.slice(0, 16) : "";
}

interface FormState {
  name: string;
  submission_type: SubmissionType;
  year: string;
  semester: string;
  period_id: string;
  starts_at: string;
  ends_at: string;
  notes: string;
}

function emptyForm(type: SubmissionType = "risk_proposal"): FormState {
  const year = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Makassar", year: "numeric" }).format(new Date()));
  const label = TYPE_OPTIONS.find((t) => t.value === type)?.label ?? "";
  return {
    name: label ? `${label} ${year}` : "",
    submission_type: type,
    year: String(year),
    semester: "",
    period_id: "",
    starts_at: "",
    ends_at: "",
    notes: "",
  };
}

/**
 * Jadwal pengisian (deadline). Dengan `submissionType`, komponen dikunci ke satu jenis dan tampil ringkas
 * di dalam menu terkait (Usulan Risiko / Usulan Manris), hanya untuk PIC SIMANRIS.
 */
export function SubmissionPeriodView({
  submissionType,
  onChanged,
}: {
  submissionType?: SubmissionType;
  onChanged?: () => void;
} = {}) {
  const { can } = useSimanrisActor();
  const canManage = can("submission_period.manage");
  const embedded = Boolean(submissionType);

  const [items, setItems] = useState<SubmissionPeriodItem[]>([]);
  const [periods, setPeriods] = useState<PeriodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const [typeFilter, setTypeFilter] = useState<string>(submissionType ?? "");
  const [yearFilter, setYearFilter] = useState("");

  const [editing, setEditing] = useState<SubmissionPeriodItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [closing, setClosing] = useState<SubmissionPeriodItem | null>(null);
  const [closeNotes, setCloseNotes] = useState("");
  const [reopening, setReopening] = useState<SubmissionPeriodItem | null>(null);
  const [reopenEnd, setReopenEnd] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const confirmAction = useConfirm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await simanrisApi.listSubmissionPeriods({ submission_type: typeFilter, year: yearFilter });
      setItems(data.items);
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err, "Gagal memuat periode pengisian.") });
    } finally {
      setLoading(false);
    }
  }, [typeFilter, yearFilter]);

  useEffect(() => {
    if (canManage) void load();
  }, [canManage, load]);

  useEffect(() => {
    if (!canManage) return;
    simanrisApi
      .getMasterOptions()
      .then((m) => setPeriods(m.periods))
      .catch(() => setPeriods([]));
  }, [canManage]);

  const stats = useMemo(
    () => ({
      total: items.length,
      open: items.filter((i) => i.state === "open").length,
      upcoming: items.filter((i) => i.state === "upcoming").length,
      done: items.filter((i) => i.state === "ended" || i.state === "closed").length,
    }),
    [items],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm(submissionType));
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (item: SubmissionPeriodItem) => {
    setEditing(item);
    setForm({
      name: item.name,
      submission_type: item.submission_type,
      year: String(item.year),
      semester: item.semester ? String(item.semester) : "",
      period_id: item.period_id ? String(item.period_id) : "",
      starts_at: toLocalInput(item.starts_at),
      ends_at: toLocalInput(item.ends_at),
      notes: item.notes ?? "",
    });
    setErrors({});
    setFormOpen(true);
  };

  const submitForm = async () => {
    const ok = await confirmAction({
      action: editing ? "update" : "create",
      entity: "periode pengisian",
      target: form.name.trim(),
      details: [
        { label: "Mulai", value: form.starts_at ? form.starts_at.replace("T", " ") + " WITA" : "-" },
        { label: "Deadline", value: form.ends_at ? form.ends_at.replace("T", " ") + " WITA" : "-" },
      ],
    });
    if (!ok) return;
    setSaving(true);
    setErrors({});
    const payload: SubmissionPeriodPayload = {
      name: form.name.trim(),
      submission_type: form.submission_type,
      year: Number(form.year),
      semester: form.semester ? Number(form.semester) : null,
      period_id: form.period_id ? Number(form.period_id) : null,
      starts_at: form.starts_at,
      ends_at: form.ends_at,
      notes: form.notes.trim() || null,
    };
    try {
      if (editing) {
        await simanrisApi.updateSubmissionPeriod(editing.id, payload);
        setNotice({ type: "success", text: "Periode pengisian diperbarui." });
      } else {
        await simanrisApi.createSubmissionPeriod(payload);
        setNotice({ type: "success", text: "Periode pengisian dibuat." });
      }
      setFormOpen(false);
      await load();
      onChanged?.();
    } catch (err) {
      setErrors(extractFieldErrors(err));
      if (Object.keys(extractFieldErrors(err)).length === 0) {
        setErrors({ _general: extractApiErrorMessage(err) });
      }
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (fn: () => Promise<unknown>, success: string, after: () => void) => {
    setSaving(true);
    try {
      await fn();
      setNotice({ type: "success", text: success });
      after();
      await load();
      onChanged?.();
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: SubmissionPeriodItem) => {
    const ok = await confirmAction({
      action: "delete",
      entity: "periode pengisian",
      target: item.name,
      message: `Periode "${item.name}" belum dibuka, jadi aman dihapus. Penghapusan tetap tercatat di log audit.`,
    });
    if (!ok) return;
    await runAction(() => simanrisApi.deleteSubmissionPeriod(item.id), "Periode dihapus.", () => undefined);
  };

  if (!canManage) {
    return embedded ? null : <ReadOnlyBanner>Pengaturan jadwal pengisian hanya untuk PIC SIMANRIS.</ReadOnlyBanner>;
  }

  const set = (key: keyof FormState, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const lockType = editing !== null && editing.state !== "upcoming";

  return (
    <div className={embedded ? "space-y-3 rounded-2xl border border-blue-100 bg-blue-50/40 p-4" : "space-y-5"}>
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Clock className="h-4 w-4 text-[#005baa]" /> Jadwal & Deadline Pengisian
            </h3>
            <p className="text-xs text-slate-500">Di luar jadwal, isian baru ditolak. Waktu dalam WITA.</p>
          </div>
          <button type="button" className={primaryButton} onClick={openCreate}>
            <Plus className="h-4 w-4" /> Tambah Jadwal
          </button>
        </div>
      ) : (
        <>
          <section className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900">Jadwal Pengisian</h2>
            <button type="button" className={primaryButton} onClick={openCreate}>
              <Plus className="h-4 w-4" /> Tambah Periode
            </button>
          </section>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Total periode" value={stats.total} tone="slate" />
            <StatCard label="Sedang dibuka" value={stats.open} tone="emerald" />
            <StatCard label="Belum dibuka" value={stats.upcoming} />
            <StatCard label="Berakhir / ditutup" value={stats.done} tone="amber" />
          </div>
        </>
      )}

      <NoticeBar notice={notice} onClose={() => setNotice(null)} />

      <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
          {!embedded && (
            <select className={`${inputClass} max-w-[200px]`} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filter jenis">
              <option value="">Semua jenis</option>
              {TYPE_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          )}
          <input
            className={`${inputClass} max-w-[140px]`}
            type="number"
            placeholder="Tahun"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            aria-label="Filter tahun"
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat periode…
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">Belum ada jadwal. Tambahkan jadwal agar pegawai tahu deadline pengisian.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nama periode</th>
                  {!embedded && <th className="px-4 py-3">Jenis</th>}
                  <th className="px-4 py-3">Tahun / Semester</th>
                  <th className="px-4 py-3">Mulai – Deadline (WITA)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Diperbarui</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      {item.period && <p className="text-xs text-slate-500">Khusus {item.period.period_name}</p>}
                      {item.notes && <p className="mt-1 text-xs text-slate-500">{item.notes}</p>}
                    </td>
                    {!embedded && <td className="px-4 py-3 text-slate-700">{item.type_label}</td>}
                    <td className="px-4 py-3 text-slate-700">
                      {item.year}
                      {item.semester ? ` · Semester ${item.semester}` : ""}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{formatDateWita(item.starts_at, true)}</p>
                      <p className="text-xs text-slate-500">s.d. {formatDateWita(item.ends_at, true)}</p>
                      {item.reopened_at && <p className="mt-1 text-[11px] text-amber-700">Dibuka ulang {formatDateWita(item.reopened_at, true)}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${SUBMISSION_STATE_STYLES[item.state]}`}>
                        {item.state_label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {item.updated_by_name ?? item.created_by_name ?? "-"}
                      <br />
                      {formatDateWita(item.updated_at, true)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {(item.state === "upcoming" || item.state === "open") && (
                          <button type="button" className={secondaryButton} onClick={() => openEdit(item)}>
                            <Pencil className="h-3.5 w-3.5" /> Ubah
                          </button>
                        )}
                        {item.can_close && (item.state === "open" || item.state === "upcoming") && (
                          <button type="button" className={secondaryButton} onClick={() => { setClosing(item); setCloseNotes(""); }}>
                            <Lock className="h-3.5 w-3.5" /> Tutup
                          </button>
                        )}
                        {item.can_reopen && (
                          <button type="button" className={secondaryButton} onClick={() => { setReopening(item); setReopenEnd(""); setReopenReason(""); }}>
                            <RotateCcw className="h-3.5 w-3.5" /> Buka Ulang
                          </button>
                        )}
                        {item.can_delete && (
                          <button type="button" className={`${secondaryButton} text-red-600`} disabled={saving} onClick={() => void handleDelete(item)}>
                            <Trash2 className="h-3.5 w-3.5" /> Hapus
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && (
        <Modal
          title={editing ? "Ubah Jadwal Pengisian" : "Tambah Jadwal Pengisian"}
          subtitle="Tanggal dan jam dibaca sebagai WITA (UTC+8)."
          onClose={() => setFormOpen(false)}
          footer={
            <>
              <button type="button" className={secondaryButton} onClick={() => setFormOpen(false)}>
                Batal
              </button>
              <button type="button" className={primaryButton} disabled={saving} onClick={submitForm}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
              </button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {errors._general && <p className="sm:col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors._general}</p>}
            <label className="sm:col-span-2 text-sm font-semibold text-slate-700">
              Nama periode
              <input className={`${inputClass} mt-1`} value={form.name} maxLength={150} onChange={(e) => set("name", e.target.value)} placeholder="Contoh: Usulan Risiko Semester II 2026" />
              <FieldError message={errors.name} />
            </label>
            {!embedded && (
              <label className="text-sm font-semibold text-slate-700">
                Jenis pengisian
                <select className={`${inputClass} mt-1`} value={form.submission_type} disabled={lockType} onChange={(e) => set("submission_type", e.target.value)}>
                  {TYPE_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <FieldError message={errors.submission_type} />
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold text-slate-700">
                Tahun
                <input className={`${inputClass} mt-1`} type="number" value={form.year} onChange={(e) => set("year", e.target.value)} />
                <FieldError message={errors.year} />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Semester
                <select className={`${inputClass} mt-1`} value={form.semester} onChange={(e) => set("semester", e.target.value)}>
                  <option value="">—</option>
                  <option value="1">I</option>
                  <option value="2">II</option>
                </select>
                <FieldError message={errors.semester} />
              </label>
            </div>
            <label className="sm:col-span-2 text-sm font-semibold text-slate-700">
              Berlaku untuk periode risiko (opsional)
              <select className={`${inputClass} mt-1`} value={form.period_id} onChange={(e) => set("period_id", e.target.value)}>
                <option value="">Semua periode</option>
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.period_name}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs font-normal text-slate-500">
                Bila dipilih, usulan hanya diterima untuk periode risiko tersebut.
              </span>
              <FieldError message={errors.period_id} />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Mulai
              <input className={`${inputClass} mt-1`} type="datetime-local" value={form.starts_at} onChange={(e) => set("starts_at", e.target.value)} />
              <FieldError message={errors.starts_at} />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Deadline
              <input className={`${inputClass} mt-1`} type="datetime-local" value={form.ends_at} onChange={(e) => set("ends_at", e.target.value)} />
              <FieldError message={errors.ends_at} />
            </label>
            <label className="sm:col-span-2 text-sm font-semibold text-slate-700">
              Catatan (opsional)
              <textarea className={`${inputClass} mt-1`} rows={2} value={form.notes} onChange={(e) => set("notes", e.target.value)} />
              <FieldError message={errors.notes} />
            </label>
          </div>
        </Modal>
      )}

      {closing && (
        <Modal
          title="Tutup periode pengisian?"
          subtitle={closing.name}
          onClose={() => setClosing(null)}
          footer={
            <>
              <button type="button" className={secondaryButton} onClick={() => setClosing(null)}>
                Batal
              </button>
              <button
                type="button"
                className={primaryButton}
                disabled={saving}
                onClick={() => runAction(() => simanrisApi.closeSubmissionPeriod(closing.id, closeNotes), "Periode ditutup.", () => setClosing(null))}
              >
                <Lock className="h-4 w-4" /> Tutup Periode
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Setelah ditutup, isian baru ditolak walaupun tanggal berakhir belum lewat. Periode tidak terbuka otomatis.
          </p>
          <label className="mt-3 block text-sm font-semibold text-slate-700">
            Catatan (opsional)
            <textarea className={`${inputClass} mt-1`} rows={2} value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} />
          </label>
        </Modal>
      )}

      {reopening && (
        <Modal
          title="Buka ulang periode"
          subtitle={reopening.name}
          onClose={() => setReopening(null)}
          footer={
            <>
              <button type="button" className={secondaryButton} onClick={() => setReopening(null)}>
                Batal
              </button>
              <button
                type="button"
                className={primaryButton}
                disabled={saving || !reopenEnd || reopenReason.trim().length < 10}
                onClick={() =>
                  runAction(
                    () => simanrisApi.reopenSubmissionPeriod(reopening.id, reopenEnd, reopenReason.trim()),
                    "Periode dibuka ulang dan tercatat di log audit.",
                    () => setReopening(null),
                  )
                }
              >
                <RotateCcw className="h-4 w-4" /> Buka Ulang
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              Tindakan ini dicatat di log audit beserta alasannya.
            </div>
            <label className="block text-sm font-semibold text-slate-700">
              Tanggal berakhir baru (WITA)
              <input className={`${inputClass} mt-1`} type="datetime-local" value={reopenEnd} onChange={(e) => setReopenEnd(e.target.value)} />
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              Alasan buka ulang (min. 10 karakter)
              <textarea className={`${inputClass} mt-1`} rows={3} value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} />
            </label>
          </div>
        </Modal>
      )}
    </div>
  );
}
