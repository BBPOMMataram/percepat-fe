"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Info,
  Link2,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import { useSimanrisActor } from "../context/SimanrisActorContext";
import { SubmissionWindowBanner } from "./SubmissionWindowBanner";
import { SubmissionPeriodView } from "../management/SubmissionPeriodView";
import { useConfirm } from "../shared/ConfirmDialog";
import {
  MANRIS_VERIFICATION_LABELS,
  type ManrisChangeType,
  type ManrisCompleteness,
  type ManrisProposalFilters,
  type ManrisProposalItem,
  type ManrisProposalListData,
  type ManrisVerificationStatus,
  type PeriodItem,
  type RiskFunctionItem,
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

const MAX_FILE_MB = 10;
const ACCEPTED_FILES = ".pdf,.docx,.jpg,.jpeg,.png";

const VERIFICATION_STYLES: Record<ManrisVerificationStatus, string> = {
  pending: "bg-slate-100 text-slate-700",
  verified: "bg-emerald-100 text-emerald-800",
  revision: "bg-amber-100 text-amber-800",
};

function VerificationPill({ status }: { status: ManrisVerificationStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${VERIFICATION_STYLES[status] ?? ""}`}>
      {MANRIS_VERIFICATION_LABELS[status] ?? status}
    </span>
  );
}

/** Tautan eksternal aman: hanya http/https, dibuka di tab baru tanpa akses ke halaman ini. */
function SafeLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  if (!href || !/^https?:\/\//i.test(href)) return <span className="text-slate-400">-</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-[#005baa] hover:underline">
      {children}
      <ExternalLink className="h-3 w-3" />
    </a>
  );
}

function changeSummaryText(item: Pick<ManrisProposalItem, "change_type" | "new_risk_count" | "modified_risk_count" | "change_type_label">) {
  if (item.change_type === "same_as_last_year") return "Sama seperti tahun lalu";
  const parts: string[] = [];
  if (item.new_risk_count > 0) parts.push(`${item.new_risk_count} baru`);
  if (item.modified_risk_count > 0) parts.push(`${item.modified_risk_count} berubah`);
  return parts.join(" · ") || item.change_type_label;
}

/**
 * Menu Usulan Manris (/simanris/usulan-manris) — laporan inisiasi manajemen risiko per fungsi.
 * - Katim terikat pada fungsinya: hanya dapat mengisi/mengubah Usulan Manris untuk fungsi itu. Admin MR: semua fungsi.
 * - Pimpinan: lihat & ekspor saja.
 * - Ubah/hapus: penginput, Katim fungsi itu, PIC fungsi, Admin MR. Verifikasi: Admin MR.
 * Satu laporan per fungsi per periode; aturan ditegakkan ulang di backend.
 */
export function ManrisProposalView() {
  const { me, can } = useSimanrisActor();
  // Dinaikkan setiap PIC mengubah jadwal agar banner jadwal ikut diperbarui.
  const [scheduleVersion, setScheduleVersion] = useState(0);
  // Izin isi berlingkup fungsi: tombol muncul bila ada izin untuk setidaknya satu fungsi.
  const canCreate = Boolean(me?.permissions.includes("manris.create"));
  const canExport = can("manris.export");

  const [periods, setPeriods] = useState<PeriodItem[]>([]);
  const [functions, setFunctions] = useState<RiskFunctionItem[]>([]);
  const fillScope = me?.function_scopes?.["manris.create"];
  const fillFunctions = useMemo(
    () => (fillScope ? functions.filter((f) => fillScope.includes(f.id)) : functions),
    [functions, fillScope],
  );
  const [filters, setFilters] = useState<ManrisProposalFilters>({ page: 1, per_page: 20 });
  const [searchInput, setSearchInput] = useState("");
  const [data, setData] = useState<ManrisProposalListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const confirmAction = useConfirm();
  const [exporting, setExporting] = useState(false);

  const [formTarget, setFormTarget] = useState<{ item: ManrisProposalItem | null; functionId?: number } | null>(null);
  const [detailTarget, setDetailTarget] = useState<ManrisProposalItem | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<ManrisProposalItem | null>(null);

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

  const load = useCallback(async () => {
    if (filters.period_id === undefined) return;
    setLoading(true);
    setError(null);
    try {
      setData(await simanrisApi.listManrisProposals(filters));
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal memuat daftar Usulan Manris."));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.search === (searchInput.trim() || undefined) ? f : { ...f, search: searchInput.trim() || undefined, page: 1 }));
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const setFilter = (patch: Partial<ManrisProposalFilters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const handleExport = async () => {
    setExporting(true);
    try {
      await simanrisApi.downloadManrisProposalsExcel(filters);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal mengekspor Usulan Manris."));
    } finally {
      setExporting(false);
    }
  };

  const afterChange = (message: string) => {
    setNotice(message);
    setFormTarget(null);
    setVerifyTarget(null);
    setDetailTarget(null);
    void load();
  };

  const handleDelete = async (item: ManrisProposalItem) => {
    const ok = await confirmAction({
      action: "delete",
      entity: "Usulan Manris",
      message: (
        <>
          Laporan <strong>{item.function_name}</strong> periode {item.period_name} akan dihapus. Setelah itu fungsi ini dapat melapor ulang.
        </>
      ),
    });
    if (!ok) return;
    setError(null);
    try {
      await simanrisApi.deleteManrisProposal(item.id);
      afterChange("Usulan Manris dihapus.");
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal menghapus Usulan Manris."));
    }
  };

  const openReported = (proposalId: number | null) => {
    const item = data?.items.find((i) => i.id === proposalId);
    if (item) setDetailTarget(item);
  };

  const readOnlyReason = useMemo(() => {
    if (canCreate) return null;
    if (me?.is_katim && !me.is_pimpinan) return "Fungsi Anda belum terdeteksi sehingga belum dapat mengisi Usulan Manris. Hubungi PIC SIMANRIS.";
    if (me?.is_pimpinan) return "Pimpinan memiliki akses lihat dan ekspor pada Usulan Manris.";
    return "Akun Anda hanya memiliki akses lihat pada Usulan Manris.";
  }, [canCreate, me]);

  return (
    <div className="space-y-5">
      <SubmissionWindowBanner key={scheduleVersion} type="manris_proposal" />
      {can("submission_period.manage") && (
        <SubmissionPeriodView submissionType="manris_proposal" onChanged={() => setScheduleVersion((v) => v + 1)} />
      )}
      <section className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="max-w-2xl">
          <h2 className="text-base font-bold text-slate-900">Usulan Manris</h2>
          <p className="mt-1 text-sm text-slate-600">
            Laporan inisiasi manajemen risiko per fungsi: jumlah risiko, ada atau tidaknya risiko baru/berubah, link data dukung,
            dan notulensi rapat pembahasan. Setiap fungsi cukup satu laporan per periode.
          </p>
          {fillScope && fillFunctions.length > 0 && (
            <p className="mt-1 text-xs font-semibold text-[#004281]">
              Anda hanya dapat mengisi untuk fungsi: {fillFunctions.map((f) => f.name).join(", ")}.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canExport && (
            <button type="button" onClick={() => void handleExport()} disabled={exporting} className={secondaryButton}>
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Ekspor Excel
            </button>
          )}
          {canCreate && (
            <button type="button" onClick={() => setFormTarget({ item: null })} className={primaryButton}>
              <Plus className="h-4 w-4" />
              Isi Usulan Manris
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

      {data?.completeness && (
        <CompletenessCard
          completeness={data.completeness}
          canFill={(functionId) => can("manris.create", functionId)}
          onFill={(functionId) => setFormTarget({ item: null, functionId })}
          onOpen={openReported}
        />
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Filter className="h-3.5 w-3.5" /> Filter
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
            value={filters.verification_status ?? ""}
            onChange={(e) => setFilter({ verification_status: (e.target.value || "") as ManrisVerificationStatus | "" })}
            className={inputClass}
            aria-label="Status verifikasi"
          >
            <option value="">Semua status verifikasi</option>
            {(Object.keys(MANRIS_VERIFICATION_LABELS) as ManrisVerificationStatus[]).map((s) => (
              <option key={s} value={s}>
                {MANRIS_VERIFICATION_LABELS[s]}
              </option>
            ))}
          </select>
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari ringkasan / notulensi / penginput"
              className={`${inputClass} pl-9`}
            />
          </label>
        </div>
      </section>

      <section className="space-y-3">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Periode</th>
                <th className="px-4 py-2.5">Fungsi</th>
                <th className="px-4 py-2.5 text-center">Jumlah Risiko</th>
                <th className="px-4 py-2.5">Perubahan</th>
                <th className="px-4 py-2.5">Data Dukung</th>
                <th className="px-4 py-2.5">Notulensi</th>
                <th className="px-4 py-2.5">Verifikasi</th>
                <th className="px-4 py-2.5">Penginput</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && !data ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#005baa]" />
                  </td>
                </tr>
              ) : data && data.items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                    Belum ada Usulan Manris untuk filter ini.
                  </td>
                </tr>
              ) : (
                data?.items.map((item) => (
                  <tr key={item.id} className="align-top hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">{item.period_name}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{item.function_name}</td>
                    <td className="px-4 py-3 text-center font-semibold text-slate-900">{item.total_risks}</td>
                    <td className="px-4 py-3 text-slate-700">{changeSummaryText(item)}</td>
                    <td className="px-4 py-3">
                      <SafeLink href={item.supporting_drive_link}>Buka</SafeLink>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5 text-slate-500">
                        {item.notulensi_text && <span title="Ada teks notulensi"><FileText className="h-4 w-4" /></span>}
                        {item.notulensi_link && <span title="Ada link notulensi"><Link2 className="h-4 w-4" /></span>}
                        {item.notulensi_file && <span title="Ada berkas notulensi"><Paperclip className="h-4 w-4" /></span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <VerificationPill status={item.verification_status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {item.submitted_by_name}
                      <span className="block text-slate-400">{formatDateWita(item.updated_at)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => setDetailTarget(item)} className={secondaryButton} aria-label="Detail">
                          <Eye className="h-4 w-4" />
                        </button>
                        {item.can_verify && (
                          <button type="button" onClick={() => setVerifyTarget(item)} className={secondaryButton} aria-label="Verifikasi">
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        )}
                        {item.can_edit && (
                          <button type="button" onClick={() => setFormTarget({ item })} className={secondaryButton} aria-label="Ubah">
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {item.can_delete && (
                          <button type="button" onClick={() => void handleDelete(item)} className={`${secondaryButton} text-red-600`} aria-label="Hapus">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {data && <Pagination pagination={data.pagination} onPage={(page) => setFilters((f) => ({ ...f, page }))} />}
      </section>

      {formTarget && (
        <ManrisFormModal
          target={formTarget.item}
          periods={periods}
          functions={formTarget.item ? functions : fillFunctions}
          defaultPeriodId={typeof filters.period_id === "number" ? filters.period_id : periods[0]?.id}
          defaultFunctionId={formTarget.functionId ?? me?.simanris_function_id ?? undefined}
          onClose={() => setFormTarget(null)}
          onSaved={afterChange}
        />
      )}
      {detailTarget && (
        <DetailModal
          item={detailTarget}
          onClose={() => setDetailTarget(null)}
          onEdit={detailTarget.can_edit ? () => setFormTarget({ item: detailTarget }) : undefined}
        />
      )}
      {verifyTarget && <VerifyModal item={verifyTarget} onClose={() => setVerifyTarget(null)} onSaved={() => afterChange("Status verifikasi diperbarui.")} />}
    </div>
  );
}

function CompletenessCard({
  completeness,
  canFill,
  onFill,
  onOpen,
}: {
  completeness: ManrisCompleteness;
  canFill: (functionId: number) => boolean;
  onFill: (functionId: number) => void;
  onOpen: (proposalId: number | null) => void;
}) {
  const pct = completeness.functions_total ? Math.round((completeness.functions_reported / completeness.functions_total) * 100) : 0;

  return (
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Kelengkapan Laporan per Fungsi</h3>
          <p className="text-xs text-slate-500">{completeness.period_name}</p>
        </div>
        <p className="text-sm font-semibold text-[#004281]">
          {completeness.functions_reported}/{completeness.functions_total} fungsi sudah melapor
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-[#005baa] transition-all" style={{ width: `${pct}%` }} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Jumlah risiko" value={completeness.total_risks} />
        <StatCard label="Risiko baru" value={completeness.total_new} tone="emerald" />
        <StatCard label="Risiko berubah" value={completeness.total_modified} tone="amber" />
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {completeness.functions.map((f) => (
          <div
            key={f.function_id}
            className={`rounded-xl border px-3 py-2.5 ${f.reported ? "border-emerald-200 bg-emerald-50/60" : "border-dashed border-slate-300 bg-slate-50"}`}
          >
            <p className="text-xs font-semibold text-slate-900">{f.name}</p>
            {f.reported ? (
              <>
                <p className="mt-1 text-[11px] text-emerald-800">
                  <CheckCircle2 className="mr-1 inline h-3 w-3" />
                  {f.total_risks} risiko · {f.change_type_label}
                </p>
                <button type="button" onClick={() => onOpen(f.proposal_id)} className="mt-1.5 text-[11px] font-semibold text-[#005baa] hover:underline">
                  Lihat laporan
                </button>
              </>
            ) : (
              <>
                <p className="mt-1 text-[11px] text-slate-500">Belum melapor</p>
                {canFill(f.function_id) && (
                  <button type="button" onClick={() => onFill(f.function_id)} className="mt-1.5 text-[11px] font-semibold text-[#005baa] hover:underline">
                    Isi sekarang
                  </button>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function ManrisFormModal({
  target,
  periods,
  functions,
  defaultPeriodId,
  defaultFunctionId,
  onClose,
  onSaved,
}: {
  target: ManrisProposalItem | null;
  periods: PeriodItem[];
  functions: RiskFunctionItem[];
  defaultPeriodId?: number;
  defaultFunctionId?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [periodId, setPeriodId] = useState<number | "">(target?.period_id ?? defaultPeriodId ?? "");
  const [functionId, setFunctionId] = useState<number | "">(target?.function_id ?? defaultFunctionId ?? "");
  const [totalRisks, setTotalRisks] = useState<string>(target ? String(target.total_risks) : "");
  const [hasChanges, setHasChanges] = useState<boolean | null>(target ? target.has_risk_changes : null);
  const [changeType, setChangeType] = useState<Exclude<ManrisChangeType, "same_as_last_year"> | "">(
    target && target.change_type !== "same_as_last_year" ? target.change_type : ""
  );
  const [newCount, setNewCount] = useState<string>(target?.new_risk_count ? String(target.new_risk_count) : "");
  const [modifiedCount, setModifiedCount] = useState<string>(target?.modified_risk_count ? String(target.modified_risk_count) : "");
  const [changeSummary, setChangeSummary] = useState(target?.change_summary ?? "");
  const [driveLink, setDriveLink] = useState(target?.supporting_drive_link ?? "");
  const [notulensiText, setNotulensiText] = useState(target?.notulensi_text ?? "");
  const [notulensiLink, setNotulensiLink] = useState(target?.notulensi_link ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const confirmAction = useConfirm();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const total = Number(totalRisks || 0);
  const nNew = changeType === "new_only" || changeType === "both" ? Number(newCount || 0) : 0;
  const nMod = changeType === "modified_only" || changeType === "both" ? Number(modifiedCount || 0) : 0;
  const exceeds = hasChanges === true && changeType !== "" && nNew + nMod > total;
  const driveLooksExternal = driveLink.trim() !== "" && !/^https:\/\/(drive|docs)\.google\.com\//i.test(driveLink.trim());
  const hasExistingFile = Boolean(target?.notulensi_file) && !removeFile;
  const hasNotulensi = notulensiText.trim() !== "" || notulensiLink.trim() !== "" || file !== null || hasExistingFile;

  const pickFile = (f: File | null) => {
    setErrors((e) => ({ ...e, notulensi_file: "" }));
    if (f && f.size > MAX_FILE_MB * 1024 * 1024) {
      setErrors((e) => ({ ...e, notulensi_file: `Ukuran berkas maksimal ${MAX_FILE_MB} MB.` }));
      setFile(null);
      return;
    }
    setFile(f);
  };

  const submit = async () => {
    const local: Record<string, string> = {};
    if (periodId === "") local.period_id = "Periode wajib dipilih.";
    if (functionId === "") local.function_id = "Fungsi wajib dipilih.";
    if (totalRisks === "" || total < 0) local.total_risks = "Jumlah risiko wajib diisi.";
    if (hasChanges === null) local.has_risk_changes = 'Jawab pertanyaan "Ada risiko berubah?".';
    if (hasChanges && changeType === "") local.change_type = "Pilih jenis perubahan.";
    if (hasChanges && (changeType === "new_only" || changeType === "both") && nNew < 1) local.new_risk_count = "Jumlah risiko baru minimal 1.";
    if (hasChanges && (changeType === "modified_only" || changeType === "both") && nMod < 1) local.modified_risk_count = "Jumlah risiko berubah minimal 1.";
    if (exceeds) local.total_risks = `Risiko baru (${nNew}) + berubah (${nMod}) melebihi jumlah risiko (${total}).`;
    if (!driveLink.trim()) local.supporting_drive_link = "Link data dukung wajib diisi.";
    if (!hasNotulensi) local.notulensi = "Isi minimal salah satu: teks, link, atau berkas notulensi.";
    if (Object.keys(local).length > 0 || periodId === "" || functionId === "" || hasChanges === null) {
      setErrors(local);
      return;
    }

    const ok = await confirmAction({
      action: target ? "update" : "create",
      entity: "Usulan Manris",
      details: [
        { label: "Fungsi", value: functions.find((fn) => fn.id === functionId)?.name ?? "-" },
        { label: "Periode", value: periods.find((p) => p.id === periodId)?.period_name ?? "-" },
        { label: "Jumlah risiko", value: total },
        { label: "Ada risiko berubah", value: hasChanges ? `Ya (baru ${nNew}, berubah ${nMod})` : "Tidak" },
      ],
    });
    if (!ok) return;

    setSaving(true);
    setErrors({});
    setError(null);
    const payload = {
      period_id: periodId,
      function_id: functionId,
      total_risks: total,
      has_risk_changes: hasChanges,
      change_type: hasChanges && changeType !== "" ? changeType : null,
      new_risk_count: nNew,
      modified_risk_count: nMod,
      change_summary: hasChanges ? changeSummary : null,
      supporting_drive_link: driveLink.trim(),
      notulensi_text: notulensiText,
      notulensi_link: notulensiLink.trim(),
      notulensi_file: file,
      remove_notulensi_file: removeFile && !file,
    };
    try {
      if (target) {
        await simanrisApi.updateManrisProposal(target.id, payload);
        onSaved("Usulan Manris berhasil diperbarui.");
      } else {
        await simanrisApi.createManrisProposal(payload);
        onSaved("Usulan Manris berhasil disimpan.");
      }
    } catch (err) {
      setErrors(extractFieldErrors(err));
      setError(extractApiErrorMessage(err, "Gagal menyimpan Usulan Manris."));
    } finally {
      setSaving(false);
    }
  };

  const radioCard = (active: boolean) =>
    `flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${active ? "border-[#005baa] bg-blue-50 font-semibold text-[#004281]" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`;

  return (
    <Modal
      wide
      title={target ? "Ubah Usulan Manris" : "Isi Usulan Manris"}
      subtitle="Satu laporan per fungsi per periode. Laporan yang diubah setelah diverifikasi akan kembali menunggu verifikasi."
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Batal
          </button>
          <button type="button" onClick={() => void submit()} disabled={saving} className={primaryButton}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {target ? "Simpan Perubahan" : "Simpan Laporan"}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}

        <div className="grid gap-3 sm:grid-cols-3">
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
            Fungsi kerja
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
          <label className="block text-xs font-semibold text-slate-700">
            Jumlah risiko
            <input type="number" min={0} max={1000} value={totalRisks} onChange={(e) => setTotalRisks(e.target.value)} className={`mt-1 ${inputClass}`} />
            <FieldError message={errors.total_risks} />
          </label>
        </div>

        <fieldset>
          <legend className="text-xs font-semibold text-slate-700">Ada risiko berubah dibanding tahun lalu?</legend>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
            <label className={radioCard(hasChanges === false)}>
              <input type="radio" name="has_changes" checked={hasChanges === false} onChange={() => setHasChanges(false)} className="accent-[#005baa]" />
              Tidak, sama seperti tahun lalu
            </label>
            <label className={radioCard(hasChanges === true)}>
              <input type="radio" name="has_changes" checked={hasChanges === true} onChange={() => setHasChanges(true)} className="accent-[#005baa]" />
              Ya, ada perubahan
            </label>
          </div>
          <FieldError message={errors.has_risk_changes} />
        </fieldset>

        {hasChanges && (
          <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/50 p-3">
            <fieldset>
              <legend className="text-xs font-semibold text-slate-700">Jenis perubahan</legend>
              <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
                {(
                  [
                    ["new_only", "Risiko baru"],
                    ["modified_only", "Perubahan risiko"],
                    ["both", "Keduanya"],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className={radioCard(changeType === value)}>
                    <input type="radio" name="change_type" checked={changeType === value} onChange={() => setChangeType(value)} className="accent-[#005baa]" />
                    {label}
                  </label>
                ))}
              </div>
              <FieldError message={errors.change_type} />
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              {(changeType === "new_only" || changeType === "both") && (
                <label className="block text-xs font-semibold text-slate-700">
                  Jumlah risiko baru
                  <input type="number" min={1} value={newCount} onChange={(e) => setNewCount(e.target.value)} className={`mt-1 ${inputClass}`} />
                  <FieldError message={errors.new_risk_count} />
                </label>
              )}
              {(changeType === "modified_only" || changeType === "both") && (
                <label className="block text-xs font-semibold text-slate-700">
                  Jumlah risiko berubah
                  <input type="number" min={1} value={modifiedCount} onChange={(e) => setModifiedCount(e.target.value)} className={`mt-1 ${inputClass}`} />
                  <FieldError message={errors.modified_risk_count} />
                </label>
              )}
            </div>
            {exceeds && (
              <p className="flex items-start gap-1.5 text-xs font-medium text-amber-800">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Risiko baru + berubah ({nNew + nMod}) melebihi jumlah risiko ({total}). Periksa kembali angkanya.
              </p>
            )}
            <label className="block text-xs font-semibold text-slate-700">
              Ringkasan perubahan (opsional)
              <textarea rows={2} maxLength={2000} value={changeSummary} onChange={(e) => setChangeSummary(e.target.value)} className={`mt-1 ${inputClass}`} />
            </label>
          </div>
        )}

        <label className="block text-xs font-semibold text-slate-700">
          Link data dukung (Google Drive) <span className="text-red-500">*</span>
          <input
            type="url"
            value={driveLink}
            onChange={(e) => setDriveLink(e.target.value)}
            placeholder="https://drive.google.com/drive/folders/..."
            className={`mt-1 ${inputClass}`}
          />
          {driveLooksExternal && !errors.supporting_drive_link && (
            <p className="mt-1 text-xs font-normal text-amber-700">Link ini bukan Google Drive. Pastikan foldernya bisa diakses tim MR.</p>
          )}
          <FieldError message={errors.supporting_drive_link} />
        </label>

        <div className="space-y-3 rounded-xl border border-slate-200 p-3">
          <div>
            <p className="text-xs font-semibold text-slate-700">
              Notulensi rapat <span className="text-red-500">*</span>
            </p>
            <p className="text-[11px] text-slate-500">Isi minimal salah satu: teks, link, atau unggah berkas (PDF/DOCX/JPG/PNG, maks. {MAX_FILE_MB} MB).</p>
          </div>
          <textarea
            rows={3}
            maxLength={20000}
            value={notulensiText}
            onChange={(e) => setNotulensiText(e.target.value)}
            placeholder="Ringkasan hasil rapat pembahasan risiko..."
            className={inputClass}
          />
          <input type="url" value={notulensiLink} onChange={(e) => setNotulensiLink(e.target.value)} placeholder="Link notulensi (opsional)" className={inputClass} />
          <FieldError message={errors.notulensi_link} />
          {target?.notulensi_file && !file && (
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <Paperclip className="h-3.5 w-3.5" />
              <span className={removeFile ? "line-through" : ""}>{target.notulensi_file.original_name}</span>
              <input type="checkbox" checked={removeFile} onChange={(e) => setRemoveFile(e.target.checked)} className="ml-2 accent-red-600" />
              Hapus berkas
            </label>
          )}
          <input
            type="file"
            accept={ACCEPTED_FILES}
            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
          />
          <FieldError message={errors.notulensi_file} />
          <FieldError message={errors.notulensi} />
        </div>

        <p className="flex items-start gap-1.5 text-xs text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#005baa]" />
          Nama Anda tercatat sebagai penginput laporan ini.
        </p>
      </div>
    </Modal>
  );
}

function DetailModal({ item, onClose, onEdit }: { item: ManrisProposalItem; onClose: () => void; onEdit?: () => void }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    if (!item.notulensi_file) return;
    setDownloading(true);
    setError(null);
    try {
      await simanrisApi.downloadManrisNotulensi(item.id, item.notulensi_file.original_name ?? "notulensi");
    } catch (err) {
      setError(extractApiErrorMessage(err, "Gagal mengunduh berkas notulensi."));
    } finally {
      setDownloading(false);
    }
  };

  const row = (label: string, value: React.ReactNode) => (
    <div className="grid gap-1 py-2 sm:grid-cols-[180px_1fr]">
      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-900">{value}</dd>
    </div>
  );

  return (
    <Modal
      wide
      title={`Usulan Manris — ${item.function_name}`}
      subtitle={item.period_name ?? undefined}
      onClose={onClose}
      footer={
        <>
          {onEdit && (
            <button type="button" onClick={onEdit} className={secondaryButton}>
              <Pencil className="h-4 w-4" /> Ubah
            </button>
          )}
          <button type="button" onClick={onClose} className={primaryButton}>
            Tutup
          </button>
        </>
      }
    >
      {error && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
      <dl className="divide-y divide-slate-100">
        {row("Jumlah risiko", <span className="font-semibold">{item.total_risks}</span>)}
        {row("Perubahan", changeSummaryText(item))}
        {item.change_summary && row("Ringkasan perubahan", <span className="whitespace-pre-line">{item.change_summary}</span>)}
        {row("Link data dukung", <SafeLink href={item.supporting_drive_link}>Buka folder data dukung</SafeLink>)}
        {row("Notulensi (teks)", item.notulensi_text ? <span className="whitespace-pre-line">{item.notulensi_text}</span> : "-")}
        {row("Link notulensi", <SafeLink href={item.notulensi_link}>Buka link notulensi</SafeLink>)}
        {row(
          "Berkas notulensi",
          item.notulensi_file ? (
            <button type="button" onClick={() => void download()} disabled={downloading} className="inline-flex items-center gap-1.5 font-medium text-[#005baa] hover:underline">
              {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              {item.notulensi_file.original_name}
            </button>
          ) : (
            "-"
          )
        )}
        {row(
          "Verifikasi",
          <span className="flex flex-wrap items-center gap-2">
            <VerificationPill status={item.verification_status} />
            {item.verified_by_name && <span className="text-xs text-slate-500">oleh {item.verified_by_name} · {formatDateWita(item.verified_at)}</span>}
          </span>
        )}
        {item.verification_notes && row("Catatan verifikasi", <span className="whitespace-pre-line">{item.verification_notes}</span>)}
        {row("Penginput", `${item.submitted_by_name}${item.submitted_by_function_name ? ` · ${item.submitted_by_function_name}` : ""}`)}
        {row("Terakhir diubah", `${formatDateWita(item.updated_at, true)}${item.updated_by_name ? ` oleh ${item.updated_by_name}` : ""}`)}
      </dl>
    </Modal>
  );
}

function VerifyModal({ item, onClose, onSaved }: { item: ManrisProposalItem; onClose: () => void; onSaved: () => void }) {
  const [status, setStatus] = useState<ManrisVerificationStatus>(item.verification_status === "pending" ? "verified" : item.verification_status);
  const [notes, setNotes] = useState(item.verification_notes ?? "");
  const confirmAction = useConfirm();
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const ok = await confirmAction({
      action: "status",
      entity: "verifikasi Usulan Manris",
      title: "Simpan hasil verifikasi?",
      details: [
        { label: "Fungsi", value: item.function_name },
        { label: "Periode", value: item.period_name },
        { label: "Status baru", value: MANRIS_VERIFICATION_LABELS[status] ?? status },
      ],
      confirmLabel: "Ya, simpan verifikasi",
    });
    if (!ok) return;
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      await simanrisApi.verifyManrisProposal(item.id, status, notes);
      onSaved();
    } catch (err) {
      setErrors(extractFieldErrors(err));
      setError(extractApiErrorMessage(err, "Gagal memperbarui verifikasi."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Verifikasi Usulan Manris"
      subtitle={`${item.function_name} · ${item.period_name ?? ""}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Batal
          </button>
          <button type="button" onClick={() => void submit()} disabled={saving || (status === "revision" && !notes.trim())} className={primaryButton}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Simpan
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
        <label className="block text-xs font-semibold text-slate-700">
          Status verifikasi
          <select value={status} onChange={(e) => setStatus(e.target.value as ManrisVerificationStatus)} className={`mt-1 ${inputClass}`}>
            {(Object.keys(MANRIS_VERIFICATION_LABELS) as ManrisVerificationStatus[]).map((s) => (
              <option key={s} value={s}>
                {MANRIS_VERIFICATION_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Catatan {status === "revision" ? <span className="text-red-500">* (wajib bila perlu perbaikan)</span> : "(opsional)"}
          <textarea rows={3} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} className={`mt-1 ${inputClass}`} />
          <FieldError message={errors.verification_notes} />
        </label>
      </div>
    </Modal>
  );
}
