"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
} from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import { useConfirm, type ConfirmOptions } from "../shared/ConfirmDialog";
import { useSimanrisActor } from "../context/SimanrisActorContext";
import type {
  SimanrisAdminItem,
  SimanrisEmployeeCandidate,
  SimanrisPicListData,
} from "../types";

type Notice = { type: "success" | "error"; text: string } | null;

/** Pencarian pegawai aktif dari Auth-BPOM (nama, email, atau NIP). */
function CandidatePicker({
  selected,
  onSelect,
}: {
  selected: SimanrisEmployeeCandidate | null;
  onSelect: (c: SimanrisEmployeeCandidate | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SimanrisEmployeeCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const handle = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        setResults(await simanrisApi.searchPicCandidates(query.trim()));
      } catch (err) {
        setError(extractApiErrorMessage(err, "Gagal mencari pegawai."));
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(handle);
  }, [query]);

  if (selected) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{selected.name}</p>
          <p className="text-xs text-slate-600">
            {selected.nip || "NIP belum diisi"} · {selected.auth_fungsi_name || "Fungsi belum diisi"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="text-xs font-semibold text-[#005baa] hover:underline"
        >
          Ganti
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama, email, atau NIP pegawai (min. 2 huruf)"
          className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-[#005baa] focus:outline-none focus:ring-2 focus:ring-[#005baa]/20"
        />
      </div>
      {loading && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Mencari pegawai...
        </p>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {results.length > 0 && (
        <ul className="mt-2 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white">
          {results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onSelect(c)}
                className="w-full px-3 py-2 text-left hover:bg-slate-50"
              >
                <p className="text-sm font-medium text-slate-900">{c.name}</p>
                <p className="text-xs text-slate-500">
                  {c.nip || "NIP -"} · {c.auth_fungsi_name || "Fungsi -"} · {c.group_jabatan || "-"}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && query.trim().length >= 2 && results.length === 0 && (
        <p className="mt-2 text-xs text-slate-500">Pegawai tidak ditemukan.</p>
      )}
    </div>
  );
}

export function PicManagementView() {
  const confirmAction = useConfirm();
  const { can, me } = useSimanrisActor();
  const canManagePic = can("pic.manage");
  const canManageAdmin = can("admin.manage");

  const [data, setData] = useState<SimanrisPicListData | null>(null);
  const [admins, setAdmins] = useState<SimanrisAdminItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [candidate, setCandidate] = useState<SimanrisEmployeeCandidate | null>(null);
  const [functionIds, setFunctionIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  const [adminCandidate, setAdminCandidate] = useState<SimanrisEmployeeCandidate | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [picData, adminData] = await Promise.all([
        simanrisApi.listPics(),
        simanrisApi.listAdmins().catch(() => [] as SimanrisAdminItem[]),
      ]);
      setData(picData);
      setAdmins(adminData);
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err, "Gagal memuat daftar PIC.") });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Prefill fungsi sesuai fungsi pegawai di Auth-BPOM.
  useEffect(() => {
    setFunctionIds(candidate?.simanris_function_id ? [candidate.simanris_function_id] : []);
  }, [candidate]);

  const functions = useMemo(() => data?.summary ?? [], [data]);

  const toggleFunction = (id: number) =>
    setFunctionIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleAssign = async () => {
    if (!candidate || functionIds.length === 0) return;
    const ok = await confirmAction({
      action: "create",
      entity: "penugasan PIC SIMANRIS",
      details: [
        { label: "Pegawai", value: candidate.name },
        { label: "Fungsi", value: functions.filter((fn) => functionIds.includes(fn.function_id)).map((fn) => fn.name).join(", ") || `${functionIds.length} fungsi` },
      ],
      confirmLabel: "Ya, tugaskan",
    });
    if (!ok) return;
    setSaving(true);
    setNotice(null);
    try {
      await simanrisApi.assignPic({ auth_user_id: candidate.id, function_ids: functionIds });
      setNotice({ type: "success", text: `${candidate.name} ditugaskan sebagai PIC SIMANRIS.` });
      setCandidate(null);
      await load();
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err, "Gagal menyimpan PIC.") });
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (key: string, action: () => Promise<unknown>, successText: string, ask: ConfirmOptions) => {
    if (!(await confirmAction(ask))) return;
    setBusyId(key);
    setNotice(null);
    try {
      await action();
      setNotice({ type: "success", text: successText });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignAdmin = async () => {
    if (!adminCandidate) return;
    const ok = await confirmAction({
      action: "status",
      title: "Tunjuk Admin MR?",
      message: "Admin MR dapat mengelola seluruh data SIMANRIS untuk semua fungsi.",
      details: [{ label: "Pegawai", value: adminCandidate.name }],
      confirmLabel: "Ya, tunjuk",
    });
    if (!ok) return;
    setSavingAdmin(true);
    setNotice(null);
    try {
      await simanrisApi.assignAdmin(adminCandidate.id);
      setNotice({ type: "success", text: `${adminCandidate.name} ditunjuk sebagai Admin MR.` });
      setAdminCandidate(null);
      await load();
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err, "Gagal menunjuk Admin MR.") });
    } finally {
      setSavingAdmin(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-[#005baa]" /> Memuat data PIC...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!canManagePic && (
        <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-[#004281]">
          <Eye className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Mode lihat. Hanya Admin MR yang dapat mengubah.</span>
        </div>
      )}

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Kartu kelengkapan PIC per fungsi */}
      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {functions.map((f) => (
          <div key={f.function_id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{f.code}</p>
            <p className="mt-0.5 line-clamp-1 text-sm font-semibold text-slate-900">{f.name}</p>
            <p
              className={`mt-2 inline-flex items-center gap-1 text-xs font-semibold ${
                f.active_pic_count > 0 ? "text-emerald-700" : "text-amber-700"
              }`}
            >
              {f.active_pic_count > 0 ? <CheckCircle2 className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
              {f.active_pic_count > 0 ? `${f.active_pic_count} PIC aktif` : "Belum ada PIC"}
            </p>
          </div>
        ))}
      </section>

      {/* Form tambah PIC */}
      {canManagePic && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <UserCheck className="h-4 w-4 text-[#005baa]" /> Tambah PIC SIMANRIS
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            PIC mengelola data pengujian dan draf risiko fungsinya.
          </p>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Pegawai</label>
              <CandidatePicker selected={candidate} onSelect={setCandidate} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Fungsi yang ditugaskan</label>
              <div className="flex flex-wrap gap-2">
                {functions.map((f) => (
                  <label
                    key={f.function_id}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      functionIds.includes(f.function_id)
                        ? "border-[#005baa] bg-blue-50 text-[#004281]"
                        : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 accent-[#005baa]"
                      checked={functionIds.includes(f.function_id)}
                      onChange={() => toggleFunction(f.function_id)}
                    />
                    {f.name}
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={!candidate || functionIds.length === 0 || saving}
                onClick={() => void handleAssign()}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#005baa] px-3 py-2 text-xs font-semibold text-white hover:bg-[#004281] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Simpan PIC
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Tabel PIC */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">Daftar PIC SIMANRIS</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Pegawai</th>
                <th className="px-4 py-2">Fungsi</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Ditugaskan oleh</th>
                {canManagePic && <th className="px-4 py-2 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={canManagePic ? 5 : 4} className="px-4 py-6 text-center text-xs text-slate-500">
                    Belum ada PIC SIMANRIS yang ditugaskan.
                  </td>
                </tr>
              )}
              {(data?.items ?? []).map((pic) => (
                <tr key={pic.id} className={pic.is_active ? "" : "bg-slate-50/70 text-slate-400"}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-slate-900">{pic.user_name}</p>
                    <p className="text-xs text-slate-500">{pic.user_nip || pic.user_email || "-"}</p>
                  </td>
                  <td className="px-4 py-2.5">{pic.risk_function?.name ?? `Fungsi #${pic.function_id}`}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        pic.is_active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {pic.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{pic.assigned_by_name || "-"}</td>
                  {canManagePic && (
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() =>
                            void runAction(
                              `toggle-${pic.id}`,
                              () => simanrisApi.togglePic(pic.id),
                              pic.is_active ? "PIC dinonaktifkan." : "PIC diaktifkan kembali.",
                              {
                                action: pic.is_active ? "danger" : "status",
                                title: pic.is_active ? "Nonaktifkan PIC?" : "Aktifkan kembali PIC?",
                                target: `${pic.user_name} — ${pic.risk_function?.name ?? ""}`,
                                entity: "PIC",
                                message: pic.is_active
                                  ? `${pic.user_name} tidak dapat lagi mengelola fungsi ${pic.risk_function?.name ?? "ini"}.`
                                  : `${pic.user_name} kembali dapat mengelola fungsi ${pic.risk_function?.name ?? "ini"}.`,
                              },
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {pic.is_active ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() =>
                            void runAction(`delete-${pic.id}`, () => simanrisApi.deletePic(pic.id), "Penugasan PIC dihapus.", {
                              action: "delete",
                              entity: "penugasan PIC",
                              message: `Penugasan ${pic.user_name} sebagai PIC ${pic.risk_function?.name ?? ""} akan dihapus.`,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          Hapus
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Admin MR */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-[#005baa]" /> Admin MR
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Admin MR mengelola Data Excel, periode, dan PIC.
          {me?.is_superadmin ? "" : " Ditunjuk oleh Superadmin."}
        </p>

        {canManageAdmin && (
          <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-start">
            <CandidatePicker selected={adminCandidate} onSelect={setAdminCandidate} />
            <button
              type="button"
              disabled={!adminCandidate || savingAdmin}
              onClick={() => void handleAssignAdmin()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#005baa] px-3 py-2 text-xs font-semibold text-white hover:bg-[#004281] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingAdmin && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Tunjuk Admin MR
            </button>
          </div>
        )}

        <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
          {admins.length === 0 && (
            <li className="px-3 py-3 text-xs text-slate-500">Belum ada Admin MR yang ditunjuk.</li>
          )}
          {admins.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className={`text-sm font-medium ${a.is_active ? "text-slate-900" : "text-slate-400"}`}>{a.user_name}</p>
                <p className="text-xs text-slate-500">
                  {a.user_email || "-"} · {a.is_active ? "Aktif" : "Nonaktif"}
                </p>
              </div>
              {canManageAdmin && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() =>
                    void runAction(
                      `admin-${a.id}`,
                      () => simanrisApi.toggleAdmin(a.id),
                      a.is_active ? "Admin MR dinonaktifkan." : "Admin MR diaktifkan kembali.",
                      {
                        action: a.is_active ? "danger" : "status",
                        title: a.is_active ? "Nonaktifkan Admin MR?" : "Aktifkan kembali Admin MR?",
                        details: [{ label: "Pegawai", value: a.user_name }],
                      },
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  {a.is_active ? "Nonaktifkan" : "Aktifkan"}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
