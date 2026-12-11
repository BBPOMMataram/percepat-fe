"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Download, Filter, Info, Loader2, Pencil, Plus, Search, ShieldAlert, Trash2 } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import { useSimanrisActor } from "../context/SimanrisActorContext";
import { SubmissionWindowBanner } from "./SubmissionWindowBanner";
import { SubmissionPeriodView } from "../management/SubmissionPeriodView";
import { useConfirm } from "../shared/ConfirmDialog";
import {
  RISK_PROPOSAL_STATUS_LABELS,
  type PeriodItem,
  type RiskFunctionItem,
  type RiskProposalFilters,
  type RiskProposalItem,
  type RiskProposalListData,
  type RiskProposalStatus,
} from "../types";
import {
  FieldError,
  Modal,
  Pagination,
  ReadOnlyBanner,
  StatCard,
  extractFieldErrors,
  formatDateWita,
  inputClass,
  primaryButton,
  secondaryButton,
} from "./shared";

const STATUS_STYLES: Record<RiskProposalStatus, string> = {
  submitted: "bg-blue-100 text-blue-800",
  reviewed: "bg-amber-100 text-amber-800",
  accepted: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-700",
};

function StatusPill({ status }: { status: RiskProposalStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700"}`}>
      {RISK_PROPOSAL_STATUS_LABELS[status] ?? status}
    </span>
  );
}

/**
 * Menu Usulan Risiko (/simanris/usulan-risiko).
 * - Pegawai (staf, outsourcing, PIC, Admin MR): ajukan usulan untuk fungsi mana pun, ubah/hapus milik sendiri.
 * - Katim: tidak membuat usulan; meninjau & mengubah status usulan pegawai di fungsinya sendiri (daftar langsung terfilter ke fungsinya).
 * - Pimpinan: mode lihat (Read-Only) + ekspor.
 * - Admin MR / PIC fungsi: tinjau & ubah status usulan.
 * Semua aturan ditegakkan ulang di backend (HTTP 403).
 */
export function RiskProposalView() {
  const { me, can } = useSimanrisActor();
  // Dinaikkan setiap PIC mengubah jadwal agar banner jadwal ikut diperbarui.
  const [scheduleVersion, setScheduleVersion] = useState(0);
  const canCreate = can("proposal.create");
  const canExport = can("proposal.export");

  const [periods, setPeriods] = useState<PeriodItem[]>([]);
  const [functions, setFunctions] = useState<RiskFunctionItem[]>([]);
  const [filters, setFilters] = useState<RiskProposalFilters>({ page: 1, per_page: 20 });
  const [searchInput, setSearchInput] = useState("");
  const [data, setData] = useState<RiskProposalListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const confirmAction = useConfirm();
  const [exporting, setExporting] = useState(false);

  const [formTarget, setFormTarget] = useState<RiskProposalItem | "new" | null>(null);
  const [reviewTarget, setReviewTarget] = useState<RiskProposalItem | null>(null);

  useEffect(() => {
    simanrisApi
      .getMasterOptions()
      .then((opts) => {
        setPeriods(opts.periods);
        setFunctions(opts.functions);
        setFilters((f) => ({ ...f, period_id: f.period_id ?? opts.periods[0]?.id ?? "" }));
      })
      .catch((err) => setError(extractApiErrorMessage(err, "Gagal memuat data periode dan fungsi.")));
  }, []);

  // Katim membuka daftar langsung di fungsinya sendiri (masih bisa diganti ke "Semua fungsi").
  useEffect(() => {
    const fnId = me?.simanris_function_id;
    if (me?.is_katim && !me.is_admin_mr && fnId) {
      setFilters((f) => (f.function_id === undefined ? { ...f, function_id: fnId } : f));
    }
  }, [me]);

  const load = useCallback(async () => {
    if (filters.period_id === undefined) return;
    setLoading(true);
    setError(null);
    try {
      setData(await simanrisApi.listRiskProposals(filters));
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal memuat daftar usulan risiko."));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  // Pencarian ditunda sedikit agar tidak memanggil API setiap ketukan.
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.search === (searchInput.trim() || undefined) ? f : { ...f, search: searchInput.trim() || undefined, page: 1 }));
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const setFilter = (patch: Partial<RiskProposalFilters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const handleExport = async () => {
    setExporting(true);
    try {
      await simanrisApi.downloadRiskProposalsExcel(filters);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal mengekspor usulan risiko."));
    } finally {
      setExporting(false);
    }
  };

  const afterChange = (message: string) => {
    setNotice(message);
    setFormTarget(null);
    setReviewTarget(null);
    void load();
  };

  const handleDelete = async (item: RiskProposalItem) => {
    const ok = await confirmAction({
      action: "delete",
      entity: "usulan risiko",
      message: (
        <>
          &ldquo;{item.risk_description}&rdquo; akan dihapus dan tidak tampil lagi di daftar.
        </>
      ),
    });
    if (!ok) return;
    setError(null);
    try {
      await simanrisApi.deleteRiskProposal(item.id);
      afterChange("Usulan risiko dihapus.");
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal menghapus usulan risiko."));
    }
  };

  const summary = data?.summary;
  const readOnlyReason = useMemo(() => {
    if (canCreate) return null;
    if (me?.is_katim) return "Sebagai Ketua Tim, Anda meninjau usulan risiko pegawai di fungsi Anda. Usulan risiko baru diajukan oleh pegawai.";
    if (me?.is_pimpinan) return "Pimpinan memiliki akses lihat dan ekspor pada daftar usulan risiko.";
    return "Akun Anda hanya memiliki akses lihat pada daftar usulan risiko.";
  }, [canCreate, me]);

  return (
    <div className="space-y-5">
      <SubmissionWindowBanner key={scheduleVersion} type="risk_proposal" />
      {can("submission_period.manage") && (
        <SubmissionPeriodView submissionType="risk_proposal" onChanged={() => setScheduleVersion((v) => v + 1)} />
      )}
      <section className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="max-w-2xl">
          <h2 className="text-base font-bold text-slate-900">Usulan Risiko</h2>
          <p className="mt-1 text-sm text-slate-600">
            Usulkan potensi risiko yang Anda temui di pekerjaan, untuk fungsi mana pun, beserta penyebabnya. Usulan akan
            ditinjau oleh Tim Manajemen Risiko sebelum masuk daftar risiko resmi balai.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canExport && (
            <button type="button" onClick={() => void handleExport()} disabled={exporting} className={secondaryButton}>
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Ekspor Excel
            </button>
          )}
          {canCreate && (
            <button type="button" onClick={() => setFormTarget("new")} className={primaryButton}>
              <Plus className="h-4 w-4" />
              Ajukan Usulan Risiko
            </button>
          )}
        </div>
      </section>

      {readOnlyReason && <ReadOnlyBanner>{readOnlyReason}</ReadOnlyBanner>}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {summary && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <StatCard label="Total usulan" value={summary.total} />
          <StatCard label="Diajukan" value={summary.by_status.submitted ?? 0} tone="slate" />
          <StatCard label="Ditinjau" value={summary.by_status.reviewed ?? 0} tone="amber" />
          <StatCard label="Diterima" value={summary.by_status.accepted ?? 0} tone="emerald" />
          <StatCard label="Usulan saya" value={summary.mine} tone="slate" />
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Filter className="h-3.5 w-3.5" /> Filter
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={filters.period_id ?? ""}
            onChange={(e) => setFilter({ period_id: e.target.value ? Number(e.target.value) : "" })}
            className={inputClass}
            aria-label="Periode"
          >
            <option value="">Semua periode</option>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.period_name}
              </option>
            ))}
          </select>
          <select
            value={filters.function_id ?? ""}
            onChange={(e) => setFilter({ function_id: e.target.value ? Number(e.target.value) : "" })}
            className={inputClass}
            aria-label="Fungsi"
          >
            <option value="">Semua fungsi</option>
            {functions.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <select
            value={filters.status ?? ""}
            onChange={(e) => setFilter({ status: (e.target.value || "") as RiskProposalStatus | "" })}
            className={inputClass}
            aria-label="Status"
          >
            <option value="">Semua status</option>
            {(Object.keys(RISK_PROPOSAL_STATUS_LABELS) as RiskProposalStatus[]).map((s) => (
              <option key={s} value={s}>
                {RISK_PROPOSAL_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari risiko / pengusul"
              className={`${inputClass} pl-9`}
            />
          </label>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(filters.mine_only)}
              onChange={(e) => setFilter({ mine_only: e.target.checked })}
              className="accent-[#005baa]"
            />
            Hanya usulan saya
          </label>
        </div>
      </section>

      <section className="space-y-3">
        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-[#005baa]" /> Memuat usulan risiko...
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <ShieldAlert className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-800">Belum ada usulan risiko</p>
            <p className="mt-1 text-xs text-slate-500">
              {canCreate ? "Jadilah yang pertama mengusulkan risiko untuk periode ini." : "Usulan dari pegawai akan tampil di sini."}
            </p>
          </div>
        ) : (
          data?.items.map((item) => (
            <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#004281]/10 px-2 py-0.5 text-xs font-semibold text-[#004281]">{item.function_name}</span>
                  <StatusPill status={item.status} />
                  {item.is_mine && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Usulan saya</span>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.can_review && (
                    <button type="button" onClick={() => setReviewTarget(item)} className={secondaryButton}>
                      <CheckCircle2 className="h-4 w-4" /> Tinjau
                    </button>
                  )}
                  {item.can_edit && (
                    <button type="button" onClick={() => setFormTarget(item)} className={secondaryButton}>
                      <Pencil className="h-4 w-4" /> Ubah
                    </button>
                  )}
                  {item.can_delete && (
                    <button type="button" onClick={() => void handleDelete(item)} className={`${secondaryButton} text-red-600`}>
                      <Trash2 className="h-4 w-4" /> Hapus
                    </button>
                  )}
                </div>
              </div>
              <dl className="mt-3 grid gap-3 md:grid-cols-3">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Risiko</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-sm text-slate-900">{item.risk_description}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Penyebab / Alasan</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-sm text-slate-700">{item.cause_or_reason}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Dampak</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-sm text-slate-700">{item.potential_impact || "-"}</dd>
                </div>
              </dl>
              {item.review_notes && (
                <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <span className="font-semibold">Catatan tinjauan{item.reviewed_by_name ? ` (${item.reviewed_by_name})` : ""}:</span>{" "}
                  {item.review_notes}
                </p>
              )}
              <p className="mt-3 text-xs text-slate-500">
                Diusulkan oleh <span className="font-medium text-slate-700">{item.submitted_by_name}</span>
                {item.submitted_by_function_name ? ` · ${item.submitted_by_function_name}` : ""} · {formatDateWita(item.created_at)} ·{" "}
                {item.period_name}
              </p>
            </article>
          ))
        )}
        {data && <Pagination pagination={data.pagination} onPage={(page) => setFilters((f) => ({ ...f, page }))} />}
      </section>

      {formTarget && (
        <RiskProposalFormModal
          target={formTarget === "new" ? null : formTarget}
          periods={periods}
          functions={functions}
          defaultPeriodId={typeof filters.period_id === "number" ? filters.period_id : periods[0]?.id}
          defaultFunctionId={me?.simanris_function_id ?? undefined}
          onClose={() => setFormTarget(null)}
          onSaved={(msg) => afterChange(msg)}
        />
      )}
      {reviewTarget && (
        <ReviewModal target={reviewTarget} onClose={() => setReviewTarget(null)} onSaved={() => afterChange("Status usulan risiko diperbarui.")} />
      )}
    </div>
  );
}

function RiskProposalFormModal({
  target,
  periods,
  functions,
  defaultPeriodId,
  defaultFunctionId,
  onClose,
  onSaved,
}: {
  target: RiskProposalItem | null;
  periods: PeriodItem[];
  functions: RiskFunctionItem[];
  defaultPeriodId?: number;
  defaultFunctionId?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [periodId, setPeriodId] = useState<number | "">(target?.period_id ?? defaultPeriodId ?? "");
  const [functionId, setFunctionId] = useState<number | "">(target?.function_id ?? defaultFunctionId ?? "");
  const [risk, setRisk] = useState(target?.risk_description ?? "");
  const [cause, setCause] = useState(target?.cause_or_reason ?? "");
  const [impact, setImpact] = useState(target?.potential_impact ?? "");
  const confirmAction = useConfirm();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (periodId === "" || functionId === "") {
      setErrors({ ...(periodId === "" ? { period_id: "Periode wajib dipilih." } : {}), ...(functionId === "" ? { function_id: "Fungsi wajib dipilih." } : {}) });
      return;
    }
    const ok = await confirmAction({
      action: target ? "update" : "submit",
      entity: "usulan risiko",
      details: [
        { label: "Fungsi", value: functions.find((fn) => fn.id === functionId)?.name ?? "-" },
        { label: "Periode", value: periods.find((p) => p.id === periodId)?.period_name ?? "-" },
      ],
      message: target ? undefined : "Usulan akan dikirim untuk ditinjau. Nama Anda tercatat sebagai pengusul.",
    });
    if (!ok) return;
    setSaving(true);
    setErrors({});
    setError(null);
    const payload = { period_id: periodId, function_id: functionId, risk_description: risk, cause_or_reason: cause, potential_impact: impact || null };
    try {
      if (target) {
        await simanrisApi.updateRiskProposal(target.id, payload);
        onSaved("Usulan risiko berhasil diperbarui.");
      } else {
        await simanrisApi.createRiskProposal(payload);
        onSaved("Usulan risiko berhasil dikirim. Terima kasih atas partisipasi Anda.");
      }
    } catch (err) {
      setErrors(extractFieldErrors(err));
      setError(extractApiErrorMessage(err, "Gagal menyimpan usulan risiko."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={target ? "Ubah Usulan Risiko" : "Ajukan Usulan Risiko"}
      subtitle="Usulan dapat diubah atau dihapus selama belum ditinjau Tim Manajemen Risiko."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Batal
          </button>
          <button type="button" onClick={() => void submit()} disabled={saving || !risk.trim() || !cause.trim()} className={primaryButton}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {target ? "Simpan Perubahan" : "Kirim Usulan"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-700">
            Periode
            <select value={periodId} onChange={(e) => setPeriodId(e.target.value ? Number(e.target.value) : "")} className={`mt-1 ${inputClass}`}>
              <option value="">Pilih periode</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.period_name}
                </option>
              ))}
            </select>
            <FieldError message={errors.period_id} />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Fungsi tujuan usulan
            <select value={functionId} onChange={(e) => setFunctionId(e.target.value ? Number(e.target.value) : "")} className={`mt-1 ${inputClass}`}>
              <option value="">Pilih fungsi</option>
              {functions.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <FieldError message={errors.function_id} />
          </label>
        </div>
        <label className="block text-xs font-semibold text-slate-700">
          Risikonya apa? <span className="text-red-500">*</span>
          <textarea rows={3} maxLength={5000} value={risk} onChange={(e) => setRisk(e.target.value)} placeholder="Contoh: Sampel rusak saat pengiriman ke laboratorium" className={`mt-1 ${inputClass}`} />
          <FieldError message={errors.risk_description} />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Penyebab / alasan mengapa ini menjadi risiko <span className="text-red-500">*</span>
          <textarea rows={3} maxLength={5000} value={cause} onChange={(e) => setCause(e.target.value)} placeholder="Contoh: Kotak pendingin tidak tersedia di semua kendaraan" className={`mt-1 ${inputClass}`} />
          <FieldError message={errors.cause_or_reason} />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Dampak (opsional)
          <textarea rows={2} maxLength={5000} value={impact} onChange={(e) => setImpact(e.target.value)} placeholder="Contoh: Hasil uji tidak valid dan harus sampling ulang" className={`mt-1 ${inputClass}`} />
          <FieldError message={errors.potential_impact} />
        </label>
        <p className="flex items-start gap-1.5 text-xs text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#005baa]" />
          Nama Anda tercatat sebagai pengusul dan terlihat oleh pegawai lain.
        </p>
      </div>
    </Modal>
  );
}

function ReviewModal({ target, onClose, onSaved }: { target: RiskProposalItem; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<RiskProposalStatus>(target.status === "submitted" ? "reviewed" : target.status);
  const [notes, setNotes] = useState(target.review_notes ?? "");
  const confirmAction = useConfirm();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const ok = await confirmAction({
      action: status === "rejected" ? "danger" : "status",
      entity: "tinjauan usulan risiko",
      title: "Simpan hasil tinjauan?",
      details: [
        { label: "Fungsi", value: target.function_name ?? "-" },
        { label: "Status baru", value: RISK_PROPOSAL_STATUS_LABELS[status] ?? status },
      ],
      confirmLabel: "Ya, simpan tinjauan",
    });
    if (!ok) return;
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      await simanrisApi.reviewRiskProposal(target.id, status, notes);
      onSaved();
    } catch (err) {
      setErrors(extractFieldErrors(err));
      setError(extractApiErrorMessage(err, "Gagal memperbarui status usulan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Tinjau Usulan Risiko"
      subtitle={`${target.function_name} · diusulkan ${target.submitted_by_name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Batal
          </button>
          <button type="button" onClick={() => void submit()} disabled={saving || (status === "rejected" && !notes.trim())} className={primaryButton}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Simpan Status
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
        <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-800">
          <p className="font-semibold">{target.risk_description}</p>
          <p className="mt-1 text-xs text-slate-600">Penyebab: {target.cause_or_reason}</p>
        </div>
        <label className="block text-xs font-semibold text-slate-700">
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as RiskProposalStatus)} className={`mt-1 ${inputClass}`}>
            {(Object.keys(RISK_PROPOSAL_STATUS_LABELS) as RiskProposalStatus[]).map((s) => (
              <option key={s} value={s}>
                {RISK_PROPOSAL_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Catatan tinjauan {status === "rejected" ? <span className="text-red-500">* (wajib bila ditolak)</span> : "(opsional)"}
          <textarea rows={3} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} className={`mt-1 ${inputClass}`} />
          <FieldError message={errors.review_notes} />
        </label>
      </div>
    </Modal>
  );
}
