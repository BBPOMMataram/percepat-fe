"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, History, Info, Loader2, Pencil, Search } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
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
import type { KatimAssignmentHistoryItem, KatimAssignmentItem, KatimAssignmentListData } from "../types";

interface EditForm {
  item: KatimAssignmentItem;
  function_id: string;
  primary_katim_user_id: string;
  notes: string;
}

function ikskTitle(item: KatimAssignmentItem): string {
  return `${item.nomor !== null ? `IKSK ${item.nomor}` : item.kode ?? "IKSK"} — ${item.name}`;
}

export function KatimAssignmentView() {
  const { can } = useSimanrisActor();
  const canManage = can("katim.manage");

  const [data, setData] = useState<KatimAssignmentListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [functionFilter, setFunctionFilter] = useState("");
  const [onlyAttention, setOnlyAttention] = useState(false);

  const [form, setForm] = useState<EditForm | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [historyFor, setHistoryFor] = useState<KatimAssignmentItem | null>(null);
  const [history, setHistory] = useState<KatimAssignmentHistoryItem[] | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await simanrisApi.listKatimAssignments({ search: debounced, function_id: functionFilter, needs_attention: onlyAttention }));
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err, "Gagal memuat data IKSK dan Katim.") });
    } finally {
      setLoading(false);
    }
  }, [debounced, functionFilter, onlyAttention]);

  useEffect(() => {
    if (canManage) void load();
  }, [canManage, load]);

  const openEdit = (item: KatimAssignmentItem) => {
    setErrors({});
    setForm({
      item,
      function_id: item.function_id ? String(item.function_id) : "",
      primary_katim_user_id: item.primary_valid && item.primary_katim_user_id ? item.primary_katim_user_id : "",
      notes: item.notes ?? "",
    });
  };

  const submit = async () => {
    if (!form) return;
    setSaving(true);
    setErrors({});
    try {
      const res = await simanrisApi.updateKatimAssignment(form.item.iksk_id, {
        function_id: form.function_id ? Number(form.function_id) : null,
        primary_katim_user_id: form.primary_katim_user_id || null,
        notes: form.notes.trim() || null,
      });
      setNotice({ type: "success", text: res.message });
      setForm(null);
      await load();
    } catch (err) {
      const fe = extractFieldErrors(err);
      setErrors(Object.keys(fe).length ? fe : { _general: extractApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (item: KatimAssignmentItem) => {
    setHistoryFor(item);
    setHistory(null);
    try {
      setHistory(await simanrisApi.getKatimAssignmentHistory(item.iksk_id));
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err) });
      setHistoryFor(null);
    }
  };

  if (!canManage) {
    return <ReadOnlyBanner>Menu Kelola Katim hanya untuk PIC SIMANRIS.</ReadOnlyBanner>;
  }

  const functionName = (id: unknown) => data?.functions.find((f) => f.id === Number(id))?.name ?? "-";

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <h2 className="text-base font-bold text-slate-900">Kelola Katim</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Daftar IKSK beserta Katim yang terdaftar di Auth-BPOM. Di sini PIC menetapkan fungsi penaung tiap IKSK dan Katim utama
          bila satu IKSK dipegang lebih dari satu Katim. Penugasan Katim di Auth-BPOM (dipakai SIPROVAL) tidak diubah.
        </p>
      </section>

      <NoticeBar notice={notice} onClose={() => setNotice(null)} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total IKSK" value={data?.summary.iksk_total ?? 0} tone="slate" />
        <StatCard label="Sudah ada fungsi" value={data?.summary.with_function ?? 0} tone="emerald" />
        <StatCard label="IKSK multi-Katim" value={data?.summary.multi_katim ?? 0} />
        <StatCard label="Perlu perhatian" value={data?.summary.needs_attention ?? 0} tone="amber" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className={`${inputClass} pl-9`} placeholder="Cari IKSK atau nama Katim…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className={`${inputClass} max-w-[220px]`} value={functionFilter} onChange={(e) => setFunctionFilter(e.target.value)} aria-label="Filter fungsi">
          <option value="">Semua fungsi</option>
          {data?.functions.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={onlyAttention} onChange={(e) => setOnlyAttention(e.target.checked)} />
          Hanya yang perlu perhatian
        </label>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat IKSK…
          </div>
        ) : (data?.items.length ?? 0) === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">Tidak ada IKSK yang cocok dengan filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">IKSK</th>
                  <th className="px-4 py-3">Katim terdaftar</th>
                  <th className="px-4 py-3">Fungsi penaung</th>
                  <th className="px-4 py-3">Catatan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((item) => (
                  <tr key={item.iksk_id} className="align-top">
                    <td className="max-w-sm px-4 py-3">
                      <p className="font-semibold text-slate-900">{ikskTitle(item)}</p>
                      {item.sasaran && <p className="mt-0.5 text-xs text-slate-500">{item.sasaran}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {item.katims.length === 0 ? (
                        <span className="text-xs text-slate-400">—</span>
                      ) : (
                        <ul className="space-y-1">
                          {item.katims.map((k) => (
                            <li key={k.katim_id} className="flex items-center gap-1.5 text-slate-700">
                              {k.is_primary && <CheckCircle2 className="h-3.5 w-3.5 text-[#005baa]" aria-label="Katim utama" />}
                              <span className={k.is_primary ? "font-semibold" : ""}>{k.name}</span>
                              {!k.is_active && <span className="text-[11px] text-red-600">nonaktif</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{item.function_name ?? <span className="text-xs text-slate-400">Belum ditetapkan</span>}</td>
                    <td className="max-w-xs px-4 py-3">
                      {item.issues.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Lengkap
                        </span>
                      ) : (
                        <ul className="space-y-0.5 text-xs text-amber-800">
                          {item.issues.map((issue) => (
                            <li key={issue} className="flex items-start gap-1">
                              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {issue}
                            </li>
                          ))}
                        </ul>
                      )}
                      {item.notes && <p className="mt-1 text-xs text-slate-500">{item.notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" className={secondaryButton} onClick={() => openEdit(item)}>
                          <Pencil className="h-3.5 w-3.5" /> Atur
                        </button>
                        <button type="button" className={secondaryButton} onClick={() => openHistory(item)} aria-label="Riwayat">
                          <History className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {form && (
        <Modal
          title="Atur IKSK"
          subtitle={ikskTitle(form.item)}
          onClose={() => setForm(null)}
          footer={
            <>
              <button type="button" className={secondaryButton} onClick={() => setForm(null)}>
                Batal
              </button>
              <button type="button" className={primaryButton} disabled={saving} onClick={submit}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
              </button>
            </>
          }
        >
          <div className="space-y-4">
            {errors._general && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors._general}</p>}
            <label className="block text-sm font-semibold text-slate-700">
              Fungsi penaung (SIMANRIS)
              <select className={`${inputClass} mt-1`} value={form.function_id} onChange={(e) => setForm({ ...form, function_id: e.target.value })}>
                <option value="">Belum ditetapkan</option>
                {data?.functions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
              <FieldError message={errors.function_id} />
            </label>
            <fieldset>
              <legend className="text-sm font-semibold text-slate-700">Katim utama</legend>
              {form.item.katims.length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">Belum ada Katim terdaftar untuk IKSK ini di Auth-BPOM.</p>
              ) : (
                <div className="mt-1 space-y-1.5">
                  {[{ user_id: "", name: "Belum ditetapkan", katim_id: 0 }, ...form.item.katims].map((k) => (
                    <label key={k.katim_id} className="flex items-center gap-2 text-sm text-slate-700">
                      <input
                        type="radio"
                        name="primary_katim"
                        checked={form.primary_katim_user_id === k.user_id}
                        onChange={() => setForm({ ...form, primary_katim_user_id: k.user_id })}
                      />
                      {k.name}
                    </label>
                  ))}
                </div>
              )}
              <FieldError message={errors.primary_katim_user_id} />
            </fieldset>
            <label className="block text-sm font-semibold text-slate-700">
              Catatan (opsional)
              <textarea className={`${inputClass} mt-1`} rows={2} value={form.notes} maxLength={1000} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </label>
            <div className="flex items-start gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-[#004281]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              Menambah atau mengganti Katim IKSK dilakukan di Auth-BPOM. Pengaturan ini hanya berlaku di SIMANRIS.
            </div>
          </div>
        </Modal>
      )}

      {historyFor && (
        <Modal title="Riwayat pengaturan IKSK" subtitle={ikskTitle(historyFor)} onClose={() => setHistoryFor(null)}>
          {history === null ? (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
            </p>
          ) : history.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada perubahan.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {history.map((h) => (
                <li key={h.id} className="py-2.5">
                  <p className="text-xs text-slate-500">
                    {h.by ?? "-"} · {formatDateWita(h.created_at, true)} WITA
                  </p>
                  <p className="mt-0.5 text-slate-700">
                    Fungsi: {functionName(h.before?.function_id)} → <span className="font-semibold">{functionName(h.after?.function_id)}</span>
                  </p>
                  <p className="text-slate-700">
                    Katim utama: {String(h.before?.primary_katim_name ?? "-")} →{" "}
                    <span className="font-semibold">{String(h.after?.primary_katim_name ?? "-")}</span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </div>
  );
}
