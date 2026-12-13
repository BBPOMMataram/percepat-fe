"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Info, Loader2, Lock, Search, ShieldCheck } from "lucide-react";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";
import { useConfirm } from "../shared/ConfirmDialog";
import { useSimanrisActor } from "../context/SimanrisActorContext";
import { Modal, Pagination, ReadOnlyBanner, StatCard, inputClass, primaryButton, secondaryButton } from "../proposal/shared";
import { NoticeBar, RoleBadge, type Notice } from "./common";
import type { ManagedUser, ManagedUserListData } from "../types";
import { MANAGED_USER_ROLE_LABELS } from "../types";

export function UserManagementView() {
  const { can } = useSimanrisActor();
  const canView = can("user.manage");
  const canAppointPic = can("admin.manage");

  const [data, setData] = useState<ManagedUserListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [role, setRole] = useState("");
  const [functionId, setFunctionId] = useState("");
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);

  const confirmAction = useConfirm();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await simanrisApi.listManagedUsers({ search: debounced, role, function_id: functionId, status, page, per_page: 20 }));
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err, "Gagal memuat data pegawai.") });
    } finally {
      setLoading(false);
    }
  }, [debounced, role, functionId, status, page]);

  useEffect(() => {
    if (canView) void load();
  }, [canView, load]);

  const togglePic = async (confirming: ManagedUser) => {
    const ok = await confirmAction({
      action: confirming.is_pic_simanris ? "danger" : "status",
      title: confirming.is_pic_simanris ? "Cabut PIC SIMANRIS?" : "Tunjuk PIC SIMANRIS?",
      message: confirming.is_pic_simanris
        ? "Akses kelola SIMANRIS pegawai ini akan dicabut."
        : "Pegawai ini akan bisa mengelola SIMANRIS.",
      details: [{ label: "Pegawai", value: confirming.name }],
      confirmLabel: confirming.is_pic_simanris ? "Ya, cabut" : "Ya, tunjuk",
    });
    if (!ok) return;
    setSaving(true);
    try {
      if (confirming.admin_record_id) {
        await simanrisApi.toggleAdmin(confirming.admin_record_id);
      } else {
        await simanrisApi.assignAdmin(confirming.id);
      }
      setNotice({
        type: "success",
        text: confirming.is_pic_simanris
          ? `${confirming.name} tidak lagi menjadi PIC SIMANRIS.`
          : `${confirming.name} ditunjuk sebagai PIC SIMANRIS.`,
      });
      await load();
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  if (!canView) {
    return <ReadOnlyBanner>Menu Kelola User hanya untuk PIC SIMANRIS.</ReadOnlyBanner>;
  }

  const summary = data?.summary;

  return (
    <div className="space-y-5">
      <NoticeBar notice={notice} onClose={() => setNotice(null)} />

      {data && !data.team_schema_ready && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          Data Tim Manris belum bisa ditampilkan. Hubungi admin sistem.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Pegawai" value={summary?.total ?? 0} tone="slate" />
        <StatCard label="PIC SIMANRIS" value={summary?.pic_simanris ?? 0} />
        <StatCard label="Tim Manris" value={summary?.tim_manris ?? 0} tone="emerald" />
        <StatCard label="Katim" value={summary?.katim ?? 0} />
        <StatCard label="Tanpa fungsi" value={summary?.without_function ?? 0} tone="amber" />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className={`${inputClass} pl-9`} placeholder="Cari nama, email, atau NIP…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className={`${inputClass} max-w-[180px]`} value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Filter peran">
          <option value="">Semua peran</option>
          {Object.entries(MANAGED_USER_ROLE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select className={`${inputClass} max-w-[220px]`} value={functionId} onChange={(e) => { setFunctionId(e.target.value); setPage(1); }} aria-label="Filter fungsi">
          <option value="">Semua fungsi</option>
          {data?.functions.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
        <select className={`${inputClass} max-w-[160px]`} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter status akun">
          <option value="">Semua status</option>
          <option value="active">Akun aktif</option>
          <option value="inactive">Akun nonaktif</option>
        </select>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Memuat pegawai…
          </div>
        ) : (data?.items.length ?? 0) === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">Tidak ada pegawai yang cocok.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Pegawai</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Penugasan</th>
                  <th className="px-4 py-3 text-right">PIC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((u) => (
                  <tr key={u.id} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      {!u.is_active && <p className="mt-1 text-[11px] font-semibold text-red-600">Akun nonaktif</p>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <RoleBadge key={r} role={r} />
                        ))}
                      </div>
                    </td>
                    <td className="max-w-sm px-4 py-3 text-xs text-slate-600">
                      {u.teams.length === 0 && u.katim_iksks.length === 0 && u.pic_functions.length === 0 && <span className="text-slate-400">—</span>}
                      {u.teams.map((t) => (
                        <p key={`${t.nama_tim}-${t.fungsi_id}`}>
                          Tim: <span className="font-semibold text-slate-800">{t.nama_tim}</span> ({t.fungsi_name ?? "-"})
                        </p>
                      ))}
                      {u.pic_functions.length > 0 && <p>PIC: {u.pic_functions.join(", ")}</p>}
                      {u.katim_iksks.length > 0 && (
                        <p className="mt-0.5">
                          Katim:{" "}
                          {u.katim_iksks.map((k, i) => (
                            <span key={k.iksk_id}>
                              {i > 0 && ", "}
                              <span className={k.is_primary ? "font-semibold text-[#004281]" : ""}>
                                {k.label.split(" — ")[0]}
                                {k.is_primary ? " (utama)" : ""}
                              </span>
                            </span>
                          ))}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.is_pic_simanris ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#004281]">
                          <ShieldCheck className="h-4 w-4" /> PIC
                        </span>
                      ) : null}
                      {canAppointPic && u.is_active && (
                        <button type="button" className={`${secondaryButton} ml-2 text-xs`} disabled={saving} onClick={() => void togglePic(u)}>
                          {u.is_pic_simanris ? "Cabut" : "Tunjuk"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && (
          <div className="border-t border-slate-100 p-3">
            <Pagination pagination={data.pagination} onPage={setPage} />
          </div>
        )}
      </section>

      {!canAppointPic && (
        <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          PIC hanya dapat ditunjuk oleh Superadmin.
        </div>
      )}

    </div>
  );
}
