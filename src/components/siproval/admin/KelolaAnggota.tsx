"use client";

import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import api from "@/utils/api";
import { DEFAULT_BASE_URL } from "../katim/table/constants/tableConstants";
import { useConfirmAction } from "../katim/table/components/useConfirmAction";
import IkskYearBar from "./IkskYearBar";

/**
 * Kelola Anggota Tim IKSK (PIC). Anggota membantu Katim mengisi RHPK pada IKSK yang ditugaskan:
 * memakai menu Katim, hanya untuk IKSK tersebut, dengan hak kolom/baris Katim yang dibantunya.
 * Data disimpan di bbpo_auth.anggotas (aplikasi SIPROVAL); semua aturan ditegakkan backend.
 */

type KatimOption = { katim_id: number; user_id: string; name: string };
/** IKSK tiap tahun punya ID sendiri: `nomor` untuk label, `year` untuk filter tahun */
type IkskOption = { id: number; nomor: number; year: number | null; name: string; katims: KatimOption[] };
type UserOption = { id: string; name: string; email: string; nip: string | null; fungsi: string | null };
type AnggotaItem = {
  id: number;
  user_id: string;
  name: string | null;
  email: string | null;
  nip: string | null;
  fungsi: string | null;
  iksk_id: number | null;
  iksk_nomor: number | null;
  year: number | null;
  iksk_name: string;
  katim: { user_id: string; name: string; otomatis: boolean } | null;
  katim_perlu_dipilih: boolean;
};

type ApiError = { response?: { data?: { message?: string; errors?: Record<string, string[]> } } };

const errorText = (err: unknown, fallback: string) => {
  const e = err as ApiError;
  const firstValidation = e.response?.data?.errors
    ? Object.values(e.response.data.errors)[0]?.[0]
    : undefined;
  return firstValidation || e.response?.data?.message || fallback;
};

const ikskLabel = (iksk: { id: number; nomor?: number | null; name: string }) =>
  `IKSK ${iksk.nomor ?? iksk.id}. ${iksk.name}`;

export default function KelolaAnggota() {
  const { user } = useSelector((state: RootState) => state.auth);
  const authQuery = user?.id ? `?user_id=${user.id}` : "";
  const endpoint = `${DEFAULT_BASE_URL}/api/superadmin/kelola-anggota`;
  const { confirmAction, confirmDialog } = useConfirmAction();

  const [anggota, setAnggota] = useState<AnggotaItem[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [iksks, setIksks] = useState<IkskOption[]>([]);
  const [schemaMessage, setSchemaMessage] = useState("");
  // Fitur Anggota Tim bisa dimatikan dari server (config siproval.anggota_enabled)
  const [disabledMessage, setDisabledMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterIksk, setFilterIksk] = useState<number | "">("");
  const [year, setYear] = useState<number | null>(null);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Formulir tambah / ubah
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AnggotaItem | null>(null);
  const [formIksk, setFormIksk] = useState<number | "">("");
  const [formKatim, setFormKatim] = useState("");
  const [formUserIds, setFormUserIds] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get(`${endpoint}${authQuery}`);
      const data = res.data?.data || {};
      setAnggota(Array.isArray(data.anggota) ? data.anggota : []);
      setUsers(Array.isArray(data.options?.users) ? data.options.users : []);
      setIksks(Array.isArray(data.options?.iksks) ? data.options.iksks : []);
      setDisabledMessage(data.enabled === false ? data.message || "Fitur Anggota Tim sedang dinonaktifkan." : "");
      setSchemaMessage(data.enabled !== false && data.schema_ready === false ? data.message || "" : "");
    } catch (err) {
      setErrorMsg(errorText(err, "Gagal memuat data anggota."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.id) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Tahun dari IKSK (relasi ke tabel years); IKSK tanpa tahun (sebelum migrasi) tampil di semua tahun
  const yearList = useMemo(() => {
    const set = new Set<number>();
    iksks.forEach((i) => i.year && set.add(i.year));
    return Array.from(set).sort((a, b) => a - b);
  }, [iksks]);
  const activeYear = year ?? (yearList.length > 0 ? yearList[yearList.length - 1] : null);
  const inYear = (y: number | null | undefined) => activeYear === null || y === null || y === undefined || y === activeYear;
  const yearIksks = useMemo(() => iksks.filter((i) => inYear(i.year)).sort((a, b) => a.nomor - b.nomor),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [iksks, activeYear]);
  const yearAnggota = useMemo(() => anggota.filter((a) => inYear(a.year)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [anggota, activeYear]);
  const yearSummaries = yearList.map((y) => ({
    year: y,
    iksk_count: iksks.filter((i) => i.year === y).length,
    katim_count: anggota.filter((a) => a.year === y).length,
  }));

  const selectYear = (y: number) => {
    setYear(y);
    setFilterIksk("");
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return yearAnggota.filter((a) => {
      if (filterIksk !== "" && a.iksk_id !== filterIksk) return false;
      if (!q) return true;
      return [a.name, a.email, a.nip, a.iksk_name, a.katim?.name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [yearAnggota, search, filterIksk]);

  const needsKatimCount = yearAnggota.filter((a) => a.katim_perlu_dipilih).length;

  const selectedIksk = iksks.find((i) => i.id === formIksk) || null;
  const katimChoices = selectedIksk?.katims ?? [];

  // Pegawai yang sudah menjadi anggota/Katim IKSK terpilih tidak ditawarkan lagi
  const unavailableIds = useMemo(() => {
    const ids = new Set<string>(katimChoices.map((k) => k.user_id));
    anggota.filter((a) => a.iksk_id === formIksk).forEach((a) => ids.add(a.user_id));
    return ids;
  }, [anggota, formIksk, katimChoices]);

  const userResults = useMemo(() => {
    const q = userSearch.toLowerCase().trim();
    return users
      .filter((u) => !unavailableIds.has(u.id))
      .filter(
        (u) =>
          !q ||
          [u.name, u.email, u.nip, u.fungsi].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)),
      )
      .slice(0, 60);
  }, [users, userSearch, unavailableIds]);

  const openAdd = () => {
    setEditing(null);
    setFormIksk(filterIksk);
    setFormKatim("");
    setFormUserIds([]);
    setUserSearch("");
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (item: AnggotaItem) => {
    setEditing(item);
    setFormIksk(item.iksk_id ?? "");
    setFormKatim(item.katim && !item.katim.otomatis ? item.katim.user_id : "");
    setFormUserIds([item.user_id]);
    setFormError("");
    setModalOpen(true);
  };

  const changeIksk = (value: string) => {
    setFormIksk(value === "" ? "" : Number(value));
    setFormKatim("");
    if (!editing) setFormUserIds([]);
  };

  const toggleUser = (id: string) =>
    setFormUserIds((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));

  const handleSave = async () => {
    if (formIksk === "") {
      setFormError("Pilih IKSK yang dibantu.");
      return;
    }
    if (katimChoices.length > 1 && !formKatim) {
      setFormError("IKSK ini punya lebih dari satu Katim. Pilih Katim yang dibantu.");
      return;
    }
    if (!editing && formUserIds.length === 0) {
      setFormError("Pilih minimal satu pegawai.");
      return;
    }
    const ok = await confirmAction({
      title: editing ? "Simpan perubahan anggota?" : "Tambah anggota?",
      message: editing
        ? `${editing.name} akan membantu ${selectedIksk ? ikskLabel(selectedIksk) : "IKSK terpilih"}.`
        : `${formUserIds.length} pegawai akan menjadi anggota ${selectedIksk ? ikskLabel(selectedIksk) : "IKSK terpilih"}.`,
      note: "Anggota bisa mengisi kolom dan baris milik Katim yang dibantunya pada IKSK ini.",
      confirmLabel: "Ya, Simpan",
    });
    if (!ok) return;

    setSaving(true);
    setFormError("");
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const payload = { iksk_id: formIksk, katim_user_id: formKatim || null };
      const res = editing
        ? await api.put(`${endpoint}/${editing.id}${authQuery}`, payload)
        : await api.post(`${endpoint}${authQuery}`, { ...payload, user_ids: formUserIds });
      setSuccessMsg(res.data?.message || "Data anggota berhasil disimpan.");
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setFormError(errorText(err, "Gagal menyimpan data anggota."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: AnggotaItem) => {
    const ok = await confirmAction({
      title: "Keluarkan anggota?",
      message: `${item.name} tidak lagi bisa mengisi data IKSK ini.`,
      target: item.iksk_name ? `IKSK ${item.iksk_nomor ?? item.iksk_id}. ${item.iksk_name}` : undefined,
      note: "Akun Auth-BPOM pegawai tidak dihapus. Data yang sudah diisi tetap tersimpan.",
      danger: true,
      confirmLabel: "Ya, Keluarkan",
    });
    if (!ok) return;
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await api.delete(`${endpoint}/${item.id}${authQuery}`);
      setSuccessMsg(res.data?.message || "Anggota berhasil dikeluarkan.");
      fetchData();
    } catch (err) {
      setErrorMsg(errorText(err, "Gagal mengeluarkan anggota."));
    }
  };

  if (disabledMessage) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Kelola Anggota</h1>
        <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {disabledMessage}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kelola Anggota</h1>
          <p className="mt-1 text-sm text-slate-600">
            Anggota membantu Katim mengisi data IKSK yang ditugaskan. Katim yang dibantu terisi otomatis bila
            IKSK hanya punya satu Katim.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          disabled={Boolean(schemaMessage)}
          className="h-11 rounded-lg bg-[#005baa] px-5 text-sm font-semibold text-white transition hover:bg-[#004b8d] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          + Tambah Anggota
        </button>
      </div>

      {yearList.length > 0 && (
        <IkskYearBar
          years={yearSummaries}
          selected={activeYear}
          onSelect={selectYear}
          summary={(y) => `${y.katim_count} anggota`}
          disabled={loading}
        />
      )}

      {schemaMessage && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {schemaMessage}
        </p>
      )}
      {successMsg && (
        <p role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {successMsg}
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {errorMsg}
        </p>
      )}
      {needsKatimCount > 0 && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {needsKatimCount} anggota belum punya Katim yang dibantu (IKSK-nya punya beberapa Katim atau belum ada
          Katim). Anggota tersebut belum bisa mengisi kolom milik Katim sampai Katim-nya dipilih.
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-semibold text-slate-800">
            {yearAnggota.length} anggota terdaftar{activeYear ? ` di tahun ${activeYear}` : ""}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={filterIksk}
              onChange={(e) => setFilterIksk(e.target.value === "" ? "" : Number(e.target.value))}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#005baa] focus:outline-none"
              aria-label="Saring IKSK"
            >
              <option value="">Semua IKSK</option>
              {yearIksks.map((i) => (
                <option key={i.id} value={i.id}>
                  {ikskLabel(i)}
                </option>
              ))}
            </select>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIP, atau Katim..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#005baa] focus:outline-none sm:w-72"
            />
          </div>
        </div>

        {loading ? (
          <p className="p-10 text-center text-sm text-slate-500">Memuat data anggota...</p>
        ) : filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">Belum ada anggota.</p>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
                <tr>
                  <th className="w-12 px-4 py-3 text-center font-semibold">No</th>
                  <th className="px-4 py-3 font-semibold">Anggota</th>
                  <th className="px-4 py-3 font-semibold">IKSK</th>
                  <th className="px-4 py-3 font-semibold">Katim yang dibantu</th>
                  <th className="w-48 px-4 py-3 text-center font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a, idx) => (
                  <tr key={a.id} className="align-top">
                    <td className="px-4 py-3 text-center text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{a.name || "-"}</p>
                      <p className="text-xs text-slate-500">
                        {[a.nip && `NIP ${a.nip}`, a.fungsi].filter(Boolean).join(" · ") || a.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-800">
                      {a.iksk_id ? `IKSK ${a.iksk_nomor ?? a.iksk_id}. ${a.iksk_name}` : "-"}
                    </td>
                    <td className="px-4 py-3">
                      {a.katim ? (
                        <span className="text-slate-800">
                          {a.katim.name}
                          {a.katim.otomatis && <span className="ml-2 text-xs text-slate-500">(otomatis)</span>}
                        </span>
                      ) : (
                        <span className="font-semibold text-amber-700">Perlu dipilih</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          className="h-9 rounded-lg border border-[#005baa] px-3 text-sm font-semibold text-[#005baa] hover:bg-[#005baa]/5"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(a)}
                          className="h-9 rounded-lg border border-red-300 px-3 text-sm font-semibold text-red-700 hover:bg-red-50"
                        >
                          Keluarkan
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div role="dialog" aria-modal="true" className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="bg-[#014083] px-6 py-4 text-white">
              <h2 className="text-lg font-bold">
                {editing ? "Ubah Penugasan Anggota" : "Tambah Anggota"}
                {activeYear ? ` ${activeYear}` : ""}
              </h2>
              {editing && <p className="text-sm text-white/80">{editing.name}</p>}
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-800">1. IKSK yang dibantu</span>
                <select
                  value={formIksk}
                  onChange={(e) => changeIksk(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#005baa] focus:outline-none"
                >
                  <option value="">Pilih IKSK</option>
                  {yearIksks.map((i) => (
                    <option key={i.id} value={i.id}>
                      {ikskLabel(i)}
                    </option>
                  ))}
                </select>
              </label>

              {selectedIksk && (
                <div>
                  <span className="mb-1.5 block text-sm font-semibold text-slate-800">2. Katim yang dibantu</span>
                  {katimChoices.length > 1 ? (
                    <select
                      value={formKatim}
                      onChange={(e) => setFormKatim(e.target.value)}
                      className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#005baa] focus:outline-none"
                    >
                      <option value="">Pilih Katim</option>
                      {katimChoices.map((k) => (
                        <option key={k.user_id} value={k.user_id}>
                          {k.name}
                        </option>
                      ))}
                    </select>
                  ) : katimChoices.length === 1 ? (
                    <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-800">
                      {katimChoices[0].name} <span className="text-slate-500">(otomatis)</span>
                    </p>
                  ) : (
                    <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                      IKSK ini belum punya Katim. Katim terisi otomatis setelah didaftarkan di Kelola User.
                    </p>
                  )}
                </div>
              )}

              {!editing && selectedIksk && (
                <div>
                  <span className="mb-1.5 block text-sm font-semibold text-slate-800">
                    3. Pilih pegawai ({formUserIds.length} dipilih)
                  </span>
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Cari nama, NIP, atau fungsi..."
                    className="mb-2 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#005baa] focus:outline-none"
                  />
                  <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                    {userResults.length === 0 ? (
                      <li className="px-3 py-3 text-sm text-slate-500">Pegawai tidak ditemukan.</li>
                    ) : (
                      userResults.map((u) => (
                        <li key={u.id}>
                          <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 hover:bg-slate-50">
                            <input
                              type="checkbox"
                              checked={formUserIds.includes(u.id)}
                              onChange={() => toggleUser(u.id)}
                              className="mt-0.5 h-5 w-5 accent-[#005baa]"
                            />
                            <span className="text-sm">
                              <span className="block font-medium text-slate-900">{u.name}</span>
                              <span className="block text-xs text-slate-500">
                                {[u.nip && `NIP ${u.nip}`, u.fungsi].filter(Boolean).join(" · ") || u.email}
                              </span>
                            </span>
                          </label>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}

              {formError && (
                <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                  {formError}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="h-11 rounded-lg bg-[#005baa] px-6 text-sm font-semibold text-white hover:bg-[#004b8d] disabled:bg-slate-300"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDialog}
    </div>
  );
}
