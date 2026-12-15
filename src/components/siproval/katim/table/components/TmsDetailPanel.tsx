"use client";

import { useEffect, useRef, useState } from "react";
import {
  fetchTmsDetails,
  saveTmsDetails,
  type TmsDetailField,
  type TmsDetailItem,
  type TmsDetailTarget,
} from "../services/rhpkApiService";
import TmsDetailTable from "./TmsDetailTable";

/**
 * Rincian produk TMS untuk tab "Data detil Pengujian" (baris DIPA BBPOM Mataram).
 * Setiap angka TMS bulanan dirinci per produk sesuai cek label pangan. Panel muncul hanya di tab yang
 * memakai fitur ini (ditentukan backend), dan formulir terbuka sendiri saat angka TMS bertambah.
 * Angka & rumus tabel tidak diubah; hak isi sama dengan hak isi sel TMS-nya (dicek backend).
 */

type Props = {
  tabId: number;
  userId?: number | string | null;
  /** Berubah setiap data tab dimuat ulang / disimpan, supaya panel ikut memperbarui angka TMS */
  refreshToken?: unknown;
};

const keyOf = (t: Pick<TmsDetailTarget, "column_key" | "row_key">) => `${t.column_key}|${t.row_key}`;

const monthLabel = (t: TmsDetailTarget) =>
  t.month_name ? t.month_name.charAt(0) + t.month_name.slice(1).toLowerCase() : t.column_label;

const emptyItem = (fields: TmsDetailField[]): TmsDetailItem =>
  Object.fromEntries(fields.map((f) => [f.key, ""]));

const errorText = (err: unknown, fallback: string) => {
  const e = err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } };
  const firstValidation = e.response?.data?.errors ? Object.values(e.response.data.errors)[0]?.[0] : undefined;
  return firstValidation || e.response?.data?.message || fallback;
};

export default function TmsDetailPanel({ tabId, userId, refreshToken }: Props) {
  const [fields, setFields] = useState<TmsDetailField[]>([]);
  const [targets, setTargets] = useState<TmsDetailTarget[]>([]);
  const [applies, setApplies] = useState(false);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState<TmsDetailTarget | null>(null);
  const [draft, setDraft] = useState<TmsDetailItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  // Kesalahan server (mis. migrasi belum dijalankan) ditampilkan, bukan disembunyikan
  const [loadError, setLoadError] = useState("");
  // Daftar produk per bulan: tampil terbuka bila sudah ada rinciannya, bisa disembunyikan per bulan
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  // Angka TMS terakhir per sel, untuk membuka formulir otomatis saat angkanya bertambah
  const lastExpected = useRef<Record<string, number | null> | null>(null);

  const openForm = (t: TmsDetailTarget, fieldList: TmsDetailField[] = fields) => {
    const rows = t.items.map((it) => ({ ...emptyItem(fieldList), ...it }));
    const want = t.can_edit ? Math.max(t.expected ?? 0, rows.length) : rows.length;
    while (rows.length < want) rows.push(emptyItem(fieldList));
    setDraft(rows);
    setFormError("");
    setOpen(t);
  };

  const load = async () => {
    try {
      const data = await fetchTmsDetails(tabId, userId);
      setApplies(Boolean(data.applies));
      setFields(data.fields || []);
      setTargets(data.targets || []);

      const prev = lastExpected.current;
      const next: Record<string, number | null> = {};
      (data.targets || []).forEach((t) => (next[keyOf(t)] = t.expected));
      lastExpected.current = next;
      setLoadError("");
      if (prev) {
        const grown = (data.targets || []).find(
          (t) =>
            t.can_edit &&
            (t.expected ?? 0) > (prev[keyOf(t)] ?? 0) &&
            t.filled < (t.expected ?? 0),
        );
        if (grown) openForm(grown, data.fields || []);
      }
    } catch (err) {
      // Tabel tetap bisa dipakai. 403/404 = tab ini tidak memakai rincian; selain itu tampilkan penyebabnya.
      const status = (err as { response?: { status?: number } }).response?.status;
      setApplies(false);
      setLoadError(
        status === 403 || status === 404 ? "" : errorText(err, "Rincian produk TMS gagal dimuat."),
      );
    }
  };

  useEffect(() => {
    lastExpected.current = null;
    setOpen(null);
    setMessage("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabId, refreshToken]);

  if (!applies) {
    return loadError ? (
      <p role="alert" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Rincian produk TMS belum bisa dimuat: {loadError}
      </p>
    ) : null;
  }

  const visible = targets
    .filter((t) => (t.expected ?? 0) > 0 || t.filled > 0)
    .sort((a, b) => (a.month ?? 99) - (b.month ?? 99));
  const rowLabel = targets[0]?.row_label || "DIPA BBPOM Mataram";

  const updateField = (index: number, key: string, value: string) =>
    setDraft((prev) => prev.map((it, i) => (i === index ? { ...it, [key]: value } : it)));

  const save = async () => {
    if (!open) return;
    setSaving(true);
    setFormError("");
    try {
      const res = await saveTmsDetails(
        tabId,
        { column_key: open.column_key, row_key: open.row_key, items: draft },
        userId,
      );
      setMessage(res.data?.message || "Rincian TMS tersimpan.");
      setOpen(null);
      load();
    } catch (err) {
      setFormError(errorText(err, "Rincian TMS gagal disimpan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h3 className="text-base font-bold text-slate-900">Rincian Produk TMS · {rowLabel}</h3>
        <p className="text-sm text-slate-600">Isi rincian label untuk setiap produk yang TMS.</p>
      </div>

      {message && (
        <p role="status" className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {message}
        </p>
      )}

      {visible.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">
          Belum ada angka TMS. Formulir rincian akan terbuka sendiri setelah angka TMS diisi dan disimpan.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {visible.map((t) => {
            const expected = t.expected ?? 0;
            const complete = t.filled === expected && expected > 0;
            const over = t.filled > expected;
            const showList = t.filled > 0 && !collapsed[keyOf(t)];
            return (
              <li key={keyOf(t)} className="px-4 py-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm">
                  <span className="font-semibold text-slate-900">{monthLabel(t)}</span>
                  <span className="text-slate-600"> · TMS {expected}</span>
                  <span
                    className={`ml-3 inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${
                      complete
                        ? "bg-emerald-100 text-emerald-800"
                        : over
                          ? "bg-red-100 text-red-800"
                          : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {complete ? "Lengkap" : over ? "Melebihi angka TMS" : "Belum lengkap"} ({t.filled}/{expected})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => openForm(t)}
                  className={`h-10 rounded-lg px-4 text-sm font-semibold ${
                    t.can_edit
                      ? "bg-[#005baa] text-white hover:bg-[#004b8d]"
                      : "border border-[#005baa] text-[#005baa] hover:bg-[#005baa]/5"
                  }`}
                >
                  {t.can_edit ? (complete ? "Ubah rincian" : "Isi rincian") : "Lihat rincian"}
                </button>
              </div>
              {t.filled > 0 && (
                <button
                  type="button"
                  onClick={() => setCollapsed((prev) => ({ ...prev, [keyOf(t)]: !prev[keyOf(t)] }))}
                  className="mt-2 text-sm font-semibold text-[#005baa] hover:underline"
                  aria-expanded={showList}
                >
                  {showList ? "Sembunyikan daftar produk" : `Tampilkan daftar produk (${t.filled})`}
                </button>
              )}
              {showList && (
                <div className="mt-2">
                  <TmsDetailTable fields={fields} items={t.items} expected={t.expected} compact />
                </div>
              )}
              </li>
            );
          })}
        </ul>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div role="dialog" aria-modal="true" className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="bg-[#014083] px-6 py-4 text-white">
              <h2 className="text-lg font-bold">
                Rincian TMS {monthLabel(open)} · {open.row_label}
              </h2>
              <p className="text-sm text-white/85">
                Angka TMS: {open.expected ?? 0} produk. Isi data sesuai label pada kemasan.
              </p>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              {draft.length === 0 && <p className="text-sm text-slate-600">Belum ada rincian.</p>}
              {draft.map((item, i) => (
                <fieldset key={i} className="rounded-xl border border-slate-200 p-4">
                  <legend className="px-1 text-sm font-bold text-slate-900">Produk {i + 1}</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {fields.map((f) => (
                      <label key={f.key} className={`block ${f.multiline ? "sm:col-span-2" : ""}`}>
                        <span className="mb-1 block text-sm font-semibold text-slate-800">
                          {f.label}
                          {f.required && <span className="text-red-600"> *</span>}
                        </span>
                        {open.can_edit ? (
                          f.multiline ? (
                            <textarea
                              value={item[f.key] ?? ""}
                              onChange={(e) => updateField(i, f.key, e.target.value)}
                              rows={2}
                              maxLength={f.max}
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#005baa] focus:outline-none"
                            />
                          ) : (
                            <input
                              value={item[f.key] ?? ""}
                              onChange={(e) => updateField(i, f.key, e.target.value)}
                              maxLength={f.max}
                              className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#005baa] focus:outline-none"
                            />
                          )
                        ) : (
                          <span className="block min-h-[1.5rem] whitespace-pre-wrap text-sm text-slate-800">
                            {item[f.key] || "-"}
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                  {open.can_edit && (
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => prev.filter((_, idx) => idx !== i))}
                      className="mt-3 text-sm font-semibold text-red-700 hover:underline"
                    >
                      Hapus produk ini
                    </button>
                  )}
                </fieldset>
              ))}
              {open.can_edit && draft.length < (open.expected ?? 0) && (
                <button
                  type="button"
                  onClick={() => setDraft((prev) => [...prev, emptyItem(fields)])}
                  className="h-11 w-full rounded-lg border border-dashed border-[#005baa] text-sm font-semibold text-[#005baa] hover:bg-[#005baa]/5"
                >
                  + Tambah produk
                </button>
              )}
              {formError && (
                <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                  {formError}
                </p>
              )}
              {open.updated_by_name && (
                <p className="text-xs text-slate-500">
                  Terakhir diisi oleh {open.updated_by_name}
                  {open.updated_at ? ` (${open.updated_at})` : ""}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={() => setOpen(null)}
                disabled={saving}
                className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                {open.can_edit ? "Batal" : "Tutup"}
              </button>
              {open.can_edit && (
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="h-11 rounded-lg bg-[#005baa] px-6 text-sm font-semibold text-white hover:bg-[#004b8d] disabled:bg-slate-300"
                >
                  {saving ? "Menyimpan..." : "Simpan Rincian"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
