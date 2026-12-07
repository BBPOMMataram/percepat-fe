"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, History, Info, Loader2, Pencil, Plus, Search, Trash2, UserCheck } from "lucide-react";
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
import { CandidateMultiPicker, NoticeBar, type Notice } from "./common";
import type {
  ManrisTeam,
  ManrisTeamHistoryItem,
  ManrisTeamListData,
  ManrisTeamMember,
  SimanrisEmployeeCandidate,
} from "../types";

const ACTION_LABELS: Record<string, string> = {
  "manris_team.member_added": "Menambah anggota",
  "manris_team.member_removed": "Mengeluarkan anggota",
  "manris_team.updated": "Mengubah data tim",
};

interface MemberForm {
  nama_tim: string;
  fungsi_id: string;
  katim_id: string;
  allow_cross_function: boolean;
  members: SimanrisEmployeeCandidate[];
  /** Tim yang sudah ada: nama & fungsi dikunci (ubah lewat "Ubah Tim"). */
  existing: boolean;
}

interface TeamForm {
  old_nama_tim: string;
  old_fungsi_id: number;
  nama_tim: string;
  fungsi_id: string;
  katim_id: string;
  allow_cross_function: boolean;
}

export function ManrisTeamView() {
  const { can } = useSimanrisActor();
  const canManage = can("team.manage");

  const [data, setData] = useState<ManrisTeamListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const [fungsiFilter, setFungsiFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  const [memberForm, setMemberForm] = useState<MemberForm | null>(null);
  const [teamForm, setTeamForm] = useState<TeamForm | null>(null);
  const [removing, setRemoving] = useState<{ team: ManrisTeam; member: ManrisTeamMember } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<ManrisTeamHistoryItem[] | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await simanrisApi.listManrisTeams({ fungsi_id: fungsiFilter, search: debounced }));
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err, "Gagal memuat Tim Manris.") });
    } finally {
      setLoading(false);
    }
  }, [fungsiFilter, debounced]);

  useEffect(() => {
    if (canManage) void load();
  }, [canManage, load]);

  const searchCandidates = useCallback((q: string) => simanrisApi.searchTeamCandidates(q), []);
  const options = data?.options;
  const schemaReady = data?.schema_ready ?? false;

  const katimLabel = useMemo(() => {
    const map = new Map<number, string>();
    options?.katims.forEach((k) => map.set(k.katim_id, `${k.name}${k.iksk_label ? ` — ${k.iksk_label}` : ""}`));
    return map;
  }, [options]);

  const openNewTeam = () => {
    setErrors({});
    setMemberForm({ nama_tim: "", fungsi_id: "", katim_id: "", allow_cross_function: false, members: [], existing: false });
  };

  const openAddMember = (team: ManrisTeam) => {
    setErrors({});
    setMemberForm({
      nama_tim: team.nama_tim,
      fungsi_id: team.fungsi_id ? String(team.fungsi_id) : "",
      katim_id: team.katim ? String(team.katim.katim_id) : "",
      allow_cross_function: false,
      members: [],
      existing: true,
    });
  };

  const openEditTeam = (team: ManrisTeam) => {
    setErrors({});
    setTeamForm({
      old_nama_tim: team.nama_tim,
      old_fungsi_id: team.fungsi_id ?? 0,
      nama_tim: team.nama_tim,
      fungsi_id: team.fungsi_id ? String(team.fungsi_id) : "",
      katim_id: team.katim ? String(team.katim.katim_id) : "",
      allow_cross_function: false,
    });
  };

  const handleError = (err: unknown) => {
    const fieldErrors = extractFieldErrors(err);
    setErrors(Object.keys(fieldErrors).length ? fieldErrors : { _general: extractApiErrorMessage(err) });
  };

  const submitMembers = async () => {
    if (!memberForm) return;
    setSaving(true);
    setErrors({});
    try {
      const res = await simanrisApi.addManrisTeamMembers({
        nama_tim: memberForm.nama_tim.trim(),
        fungsi_id: Number(memberForm.fungsi_id),
        katim_id: memberForm.katim_id ? Number(memberForm.katim_id) : null,
        user_ids: memberForm.members.map((m) => m.id),
        allow_cross_function: memberForm.allow_cross_function,
      });
      setNotice({ type: "success", text: res.message });
      setMemberForm(null);
      await load();
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(false);
    }
  };

  const submitTeam = async () => {
    if (!teamForm) return;
    setSaving(true);
    setErrors({});
    try {
      const res = await simanrisApi.updateManrisTeam({
        old_nama_tim: teamForm.old_nama_tim,
        old_fungsi_id: teamForm.old_fungsi_id,
        nama_tim: teamForm.nama_tim.trim(),
        fungsi_id: Number(teamForm.fungsi_id),
        katim_id: teamForm.katim_id ? Number(teamForm.katim_id) : null,
        allow_cross_function: teamForm.allow_cross_function,
      });
      setNotice({ type: "success", text: res.message });
      setTeamForm(null);
      await load();
    } catch (err) {
      handleError(err);
    } finally {
      setSaving(false);
    }
  };

  const confirmRemove = async () => {
    if (!removing) return;
    setSaving(true);
    try {
      const res = await simanrisApi.removeManrisTeamMember(removing.member.id);
      setNotice({ type: "success", text: res.message });
      setRemoving(null);
      await load();
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async () => {
    setHistoryOpen(true);
    setHistory(null);
    try {
      setHistory(await simanrisApi.getManrisTeamHistory());
    } catch (err) {
      setNotice({ type: "error", text: extractApiErrorMessage(err) });
      setHistoryOpen(false);
    }
  };

  if (!canManage) {
    return <ReadOnlyBanner>Menu Kelola Tim Manris hanya untuk PIC SIMANRIS.</ReadOnlyBanner>;
  }

  const fungsiSelect = (value: string, onChange: (v: string) => void, disabled = false) => (
    <select className={`${inputClass} mt-1`} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="">Pilih fungsi…</option>
      {options?.fungsis.map((f) => (
        <option key={f.id} value={f.id}>
          {f.name}
        </option>
      ))}
    </select>
  );

  const katimSelect = (value: string, onChange: (v: string) => void, disabled = false) => (
    <select className={`${inputClass} mt-1`} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="">Belum ditetapkan</option>
      {options?.katims.map((k) => (
        <option key={k.katim_id} value={k.katim_id}>
          {katimLabel.get(k.katim_id)}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="max-w-2xl">
          <h2 className="text-base font-bold text-slate-900">Kelola Tim Manris</h2>
          <p className="mt-1 text-sm text-slate-600">
            Catat nama tim, Katim, anggota, dan fungsinya. Data disimpan di tabel anggota Auth-BPOM. Mengeluarkan anggota tidak
            menghapus akun pegawai. Anggota tim otomatis boleh mengisi Entry Data Pengujian untuk fungsi timnya.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={secondaryButton} onClick={openHistory}>
            <History className="h-4 w-4" /> Riwayat
          </button>
          <button type="button" className={primaryButton} onClick={openNewTeam} disabled={!schemaReady}>
            <Plus className="h-4 w-4" /> Buat Tim
          </button>
        </div>
      </section>

      <NoticeBar notice={notice} onClose={() => setNotice(null)} />

      {data && !schemaReady && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Tim Manris belum bisa dikelola.</p>
            <p className="mt-0.5">{data.message}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Jumlah tim" value={data?.summary.teams ?? 0} />
        <StatCard label="Jumlah anggota" value={data?.summary.members ?? 0} tone="emerald" />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className={`${inputClass} pl-9`} placeholder="Cari tim, Katim, atau anggota…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className={`${inputClass} max-w-[220px]`} value={fungsiFilter} onChange={(e) => setFungsiFilter(e.target.value)} aria-label="Filter fungsi">
          <option value="">Semua fungsi</option>
          {options?.fungsis.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Memuat tim…
        </div>
      ) : (data?.teams.length ?? 0) === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          {schemaReady ? "Belum ada Tim Manris. Klik \"Buat Tim\" untuk memulai." : "Data tim akan tampil setelah migrasi Auth-BPOM dijalankan."}
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {data?.teams.map((team) => (
            <section key={team.key} className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-4">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <UserCheck className="h-4 w-4 text-[#005baa]" /> {team.nama_tim}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Fungsi {team.fungsi_name ?? "-"} · {team.member_count} anggota
                  </p>
                  <p className="mt-1 text-xs text-slate-700">
                    Katim:{" "}
                    {team.katim ? (
                      <span className="font-semibold">
                        {team.katim.name}
                        {team.katim.iksk_label ? ` (${team.katim.iksk_label})` : ""}
                      </span>
                    ) : (
                      <span className="font-semibold text-amber-700">belum ditetapkan</span>
                    )}
                  </p>
                  {team.katim_inconsistent && (
                    <p className="mt-1 text-[11px] text-amber-700">Katim antar-anggota berbeda. Simpan ulang lewat &quot;Ubah Tim&quot;.</p>
                  )}
                </div>
                <div className="flex gap-1.5">
                  <button type="button" className={secondaryButton} onClick={() => openEditTeam(team)}>
                    <Pencil className="h-3.5 w-3.5" /> Ubah Tim
                  </button>
                  <button type="button" className={secondaryButton} onClick={() => openAddMember(team)}>
                    <Plus className="h-3.5 w-3.5" /> Anggota
                  </button>
                </div>
              </header>
              <ul className="divide-y divide-slate-100">
                {team.members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-800">
                        {m.name ?? "Akun tidak ditemukan"}
                        {!m.is_active && <span className="ml-2 text-[11px] font-semibold text-red-600">nonaktif</span>}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {[m.employee_fungsi_name ?? "Tanpa fungsi", m.group_jabatan, m.nip].filter(Boolean).join(" · ")}
                        {m.cross_function && <span className="ml-1 font-semibold text-amber-700">· lintas fungsi</span>}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRemoving({ team, member: m })}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`Keluarkan ${m.name ?? "anggota"}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {memberForm && (
        <Modal
          title={memberForm.existing ? `Tambah anggota — ${memberForm.nama_tim}` : "Buat Tim Manris"}
          subtitle="Pegawai dipilih dari data aktif Auth-BPOM."
          onClose={() => setMemberForm(null)}
          wide
          footer={
            <>
              <button type="button" className={secondaryButton} onClick={() => setMemberForm(null)}>
                Batal
              </button>
              <button
                type="button"
                className={primaryButton}
                disabled={saving || memberForm.members.length === 0 || !memberForm.nama_tim.trim() || !memberForm.fungsi_id}
                onClick={submitMembers}
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
              </button>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {errors._general && <p className="sm:col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors._general}</p>}
            <label className="text-sm font-semibold text-slate-700">
              Nama tim
              <input
                className={`${inputClass} mt-1`}
                list="simanris-team-names"
                value={memberForm.nama_tim}
                disabled={memberForm.existing}
                maxLength={150}
                onChange={(e) => setMemberForm({ ...memberForm, nama_tim: e.target.value })}
                placeholder="Pilih atau ketik nama tim"
              />
              <datalist id="simanris-team-names">
                {options?.team_names.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <FieldError message={errors.nama_tim} />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Fungsi tim
              {fungsiSelect(memberForm.fungsi_id, (v) => setMemberForm({ ...memberForm, fungsi_id: v }), memberForm.existing)}
              <FieldError message={errors.fungsi_id} />
            </label>
            <label className="sm:col-span-2 text-sm font-semibold text-slate-700">
              Katim tim
              {katimSelect(memberForm.katim_id, (v) => setMemberForm({ ...memberForm, katim_id: v }), memberForm.existing)}
              <span className="mt-1 block text-xs font-normal text-slate-500">
                Daftar Katim dibaca dari penugasan Katim–IKSK di Auth-BPOM.{memberForm.existing ? " Ubah Katim lewat \"Ubah Tim\"." : ""}
              </span>
              <FieldError message={errors.katim_id} />
            </label>
            <div className="sm:col-span-2 text-sm font-semibold text-slate-700">
              Anggota
              <div className="mt-1 font-normal">
                <CandidateMultiPicker
                  search={searchCandidates}
                  selected={memberForm.members}
                  onChange={(members) => setMemberForm({ ...memberForm, members })}
                />
              </div>
              <FieldError message={errors.user_ids} />
            </div>
            <label className="sm:col-span-2 flex items-start gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                className="mt-1"
                checked={memberForm.allow_cross_function}
                onChange={(e) => setMemberForm({ ...memberForm, allow_cross_function: e.target.checked })}
              />
              <span>
                Izinkan anggota lintas fungsi
                <span className="block text-xs text-slate-500">Centang hanya bila pegawai dari fungsi lain memang ditugaskan ke tim ini.</span>
                <FieldError message={errors.allow_cross_function} />
              </span>
            </label>
          </div>
        </Modal>
      )}

      {teamForm && (
        <Modal
          title="Ubah Tim"
          subtitle="Perubahan berlaku untuk seluruh anggota tim."
          onClose={() => setTeamForm(null)}
          footer={
            <>
              <button type="button" className={secondaryButton} onClick={() => setTeamForm(null)}>
                Batal
              </button>
              <button type="button" className={primaryButton} disabled={saving || !teamForm.nama_tim.trim() || !teamForm.fungsi_id} onClick={submitTeam}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
              </button>
            </>
          }
        >
          <div className="space-y-4">
            {errors._general && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errors._general}</p>}
            <label className="block text-sm font-semibold text-slate-700">
              Nama tim
              <input className={`${inputClass} mt-1`} value={teamForm.nama_tim} maxLength={150} onChange={(e) => setTeamForm({ ...teamForm, nama_tim: e.target.value })} />
              <FieldError message={errors.nama_tim} />
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              Fungsi tim
              {fungsiSelect(teamForm.fungsi_id, (v) => setTeamForm({ ...teamForm, fungsi_id: v }))}
              <FieldError message={errors.fungsi_id} />
            </label>
            <label className="block text-sm font-semibold text-slate-700">
              Katim tim
              {katimSelect(teamForm.katim_id, (v) => setTeamForm({ ...teamForm, katim_id: v }))}
              <FieldError message={errors.katim_id} />
            </label>
            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input type="checkbox" className="mt-1" checked={teamForm.allow_cross_function} onChange={(e) => setTeamForm({ ...teamForm, allow_cross_function: e.target.checked })} />
              <span>
                Izinkan anggota lintas fungsi
                <FieldError message={errors.allow_cross_function} />
              </span>
            </label>
          </div>
        </Modal>
      )}

      {removing && (
        <Modal
          title="Keluarkan anggota?"
          subtitle={`${removing.member.name ?? "Anggota"} — ${removing.team.nama_tim}`}
          onClose={() => setRemoving(null)}
          footer={
            <>
              <button type="button" className={secondaryButton} onClick={() => setRemoving(null)}>
                Batal
              </button>
              <button type="button" className={`${primaryButton} bg-red-600 hover:bg-red-700`} disabled={saving} onClick={confirmRemove}>
                <Trash2 className="h-4 w-4" /> Keluarkan
              </button>
            </>
          }
        >
          <div className="flex items-start gap-2 text-sm text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#005baa]" />
            <p>
              Hanya keanggotaan tim yang dihapus. Akun Auth-BPOM pegawai tetap ada. Hak isi Entry Data Pengujian untuk fungsi tim ini
              dicabut paling lambat 1 menit.
            </p>
          </div>
        </Modal>
      )}

      {historyOpen && (
        <Modal title="Riwayat perubahan Tim Manris" onClose={() => setHistoryOpen(false)} wide>
          {history === null ? (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
            </p>
          ) : history.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada riwayat.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {history.map((h) => {
                const meta = (h.metadata ?? {}) as Record<string, unknown>;
                const after = (meta.after ?? {}) as Record<string, unknown>;
                return (
                  <li key={h.id} className="py-2.5">
                    <p className="font-semibold text-slate-800">
                      {ACTION_LABELS[h.action] ?? h.action}
                      {typeof meta.anggota_name === "string" && <span className="font-normal"> · {meta.anggota_name}</span>}
                    </p>
                    <p className="text-xs text-slate-500">
                      Tim {String(meta.nama_tim ?? after.nama_tim ?? "-")} · oleh {h.by ?? "-"} · {formatDateWita(h.created_at, true)} WITA
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Modal>
      )}
    </div>
  );
}
