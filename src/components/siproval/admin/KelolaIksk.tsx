"use client";

import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import api from "@/utils/api";
import { DEFAULT_BASE_URL } from "../katim/table/constants/tableConstants";
import IkskYearBar, { IkskYearSummary } from "./IkskYearBar";
import CopyYearModal from "./CopyYearModal";
import PicIkskModal, { PicAssignment, PicCandidate } from "./PicIkskModal";

/**
 * Kelola IKSK per tahun. IKSK tiap tahun disimpan terpisah (relasi ke tabel `years`):
 * IKSK 2027 tidak mengubah IKSK 2026. Alur: pilih tahun -> (tahun kosong) salin dari tahun lain
 * atau tambah satu per satu -> ubah nomor/nama bila perlu.
 */

type IkskItem = {
  id: number;
  nomor: number;
  name: string;
  katim_count: number;
  katim_names: string[];
  tab_count: number;
  /** PIC pengampu (hanya PIC ini yang bisa mengubah data IKSK) */
  pics?: PicAssignment[];
  updated_at: string | null;
};

type ApiError = { response?: { data?: { message?: string; errors?: Record<string, string[]> } } };

const errorText = (err: unknown, fallback: string) => {
  const e = err as ApiError;
  const firstValidation = e.response?.data?.errors
    ? Object.values(e.response.data.errors)[0]?.[0]
    : undefined;
  return firstValidation || e.response?.data?.message || fallback;
};

export default function KelolaIksk() {
  const { user } = useSelector((state: RootState) => state.auth);
  const authQuery = user?.id ? `?user_id=${user.id}` : "";
  const endpoint = `${DEFAULT_BASE_URL}/api/superadmin/kelola-iksk`;

  const [year, setYear] = useState<number | null>(null);
  const [years, setYears] = useState<IkskYearSummary[]>([]);
  const [yearReady, setYearReady] = useState(true);
  const [iksks, setIksks] = useState<IkskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IkskItem | null>(null);
  const [formNomor, setFormNomor] = useState("");
  const [formName, setFormName] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<IkskItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);

  // PIC pengampu per IKSK
  const [picReady, setPicReady] = useState(true);
  const [picCandidates, setPicCandidates] = useState<PicCandidate[]>([]);
  const [picTarget, setPicTarget] = useState<IkskItem | null>(null);
  const [picSaving, setPicSaving] = useState(false);
  const [picError, setPicError] = useState("");

  const yearQuery = (y: number | null) => `${authQuery}${authQuery ? "&" : "?"}${y ? `year=${y}` : ""}`;

  const fetchData = async (targetYear: number | null = year) => {
    setLoading(true);
    try {
      const res = await api.get(`${endpoint}${yearQuery(targetYear)}`);
      const data = res.data?.data || {};
      setIksks(Array.isArray(data.iksks) ? data.iksks : []);
      setYears(Array.isArray(data.years) ? data.years : []);
      setYearReady(data.year_ready !== false);
      setPicReady(data.pic_ready !== false);
      setPicCandidates(Array.isArray(data.pic_candidates) ? data.pic_candidates : []);
      if (typeof data.year === "number") setYear(data.year);
    } catch (err) {
      setErrorMsg(errorText(err, "Gagal memuat daftar IKSK."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.id) fetchData(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const selectYear = (y: number) => {
    if (y === year) return;
    setYear(y);
    setSearch("");
    setSuccessMsg("");
    setErrorMsg("");
    fetchData(y);
  };

  const addYear = async (y: number) => {
    const res = await api.post(`${endpoint}/years${authQuery}`, { year: y });
    setSuccessMsg(res.data?.message || `Tahun ${y} berhasil ditambahkan.`);
    setYear(y);
    await fetchData(y);
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return iksks;
    return iksks.filter((i) => i.name.toLowerCase().includes(q) || String(i.nomor) === q);
  }, [iksks, search]);

  const nextNomor = iksks.length > 0 ? Math.max(...iksks.map((i) => i.nomor)) + 1 : 1;

  const openAdd = () => {
    setEditing(null);
    setFormNomor(String(nextNomor));
    setFormName("");
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (item: IkskItem) => {
    setEditing(item);
    setFormNomor(String(item.nomor));
    setFormName(item.name);
    setFormError("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nomor = Number(formNomor);
    if (!Number.isInteger(nomor) || nomor < 1) {
      setFormError("Nomor IKSK wajib diisi dengan angka, misalnya 19.");
      return;
    }
    if (!formName.trim()) {
      setFormError("Nama IKSK wajib diisi.");
      return;
    }
    setSaving(true);
    setFormError("");
    setSuccessMsg("");
    try {
      const res = editing
        ? await api.put(`${endpoint}/${editing.id}${authQuery}`, { name: formName, nomor })
        : await api.post(`${endpoint}${authQuery}`, { name: formName, nomor, year });
      setSuccessMsg(res.data?.message || "IKSK berhasil disimpan.");
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setFormError(errorText(err, "Gagal menyimpan IKSK."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await api.delete(`${endpoint}/${deleteTarget.id}${authQuery}`);
      setSuccessMsg(res.data?.message || "IKSK berhasil dihapus.");
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      setErrorMsg(errorText(err, "Gagal menghapus IKSK."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const openPic = (item: IkskItem) => {
    setPicError("");
    setPicTarget(item);
  };

  const handleSavePic = async (userIds: string[]) => {
    if (!picTarget) return;
    setPicSaving(true);
    setPicError("");
    setSuccessMsg("");
    try {
      const res = await api.put(`${endpoint}/${picTarget.id}/pics${authQuery}`, { user_ids: userIds });
      setSuccessMsg(res.data?.message || "PIC pengampu berhasil disimpan.");
      setPicTarget(null);
      fetchData();
    } catch (err) {
      setPicError(errorText(err, "Gagal menyimpan PIC pengampu."));
    } finally {
      setPicSaving(false);
    }
  };

  const hasOtherYearWithIksk = years.some((y) => y.year !== year && y.iksk_count > 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Kelola IKSK</h1>
        <p className="mt-1 text-sm text-slate-600">
          IKSK disimpan per tahun. Mengubah IKSK satu tahun tidak mengubah tahun lain.
        </p>
      </div>

      {!picReady && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Pengaturan PIC pengampu belum aktif (migrasi <code>pic_iksks</code> belum dijalankan).
        </p>
      )}

      {!yearReady && (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Pemisahan IKSK per tahun belum aktif (migrasi <code>iksk_years</code> belum dijalankan). Daftar di bawah
          masih berisi semua IKSK.
        </p>
      )}

      <IkskYearBar
        years={years}
        selected={year}
        onSelect={selectYear}
        summary={(y) => `${y.iksk_count} IKSK`}
        onAddYear={yearReady ? addYear : undefined}
        disabled={loading}
      />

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

      {year !== null && !loading && iksks.length === 0 ? (
        <section className="rounded-2xl border-2 border-dashed border-[#005baa]/40 bg-white px-6 py-10 text-center">
          <h2 className="text-lg font-bold text-slate-900">Tahun {year} belum punya IKSK</h2>
          <p className="mx-auto mt-1 max-w-lg text-sm text-slate-600">
            {hasOtherYearWithIksk
              ? "Cara tercepat: salin IKSK dari tahun sebelumnya, lalu ubah yang berbeda."
              : "Tambahkan IKSK satu per satu."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {hasOtherYearWithIksk && yearReady && (
              <button
                type="button"
                onClick={() => setCopyOpen(true)}
                className="h-11 rounded-lg bg-[#005baa] px-5 text-sm font-semibold text-white hover:bg-[#004b8d]"
              >
                Salin dari Tahun Lain
              </button>
            )}
            <button
              type="button"
              onClick={openAdd}
              disabled={!yearReady}
              className="h-11 rounded-lg border border-[#005baa] px-5 text-sm font-semibold text-[#005baa] hover:bg-[#005baa]/5 disabled:border-slate-300 disabled:text-slate-400"
            >
              Tambah IKSK Manual
            </button>
          </div>
        </section>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Daftar IKSK {year ?? ""}</h2>
              <p className="text-sm text-slate-600">{iksks.length} IKSK</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor atau nama IKSK..."
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#005baa] focus:outline-none sm:w-64"
              />
              {hasOtherYearWithIksk && yearReady && (
                <button
                  type="button"
                  onClick={() => setCopyOpen(true)}
                  className="h-10 rounded-lg border border-[#005baa] px-4 text-sm font-semibold text-[#005baa] hover:bg-[#005baa]/5"
                >
                  Salin dari Tahun Lain
                </button>
              )}
              <button
                type="button"
                onClick={openAdd}
                disabled={year === null || !yearReady}
                className="h-10 rounded-lg bg-[#005baa] px-4 text-sm font-semibold text-white hover:bg-[#004b8d] disabled:bg-slate-300"
              >
                + Tambah IKSK
              </button>
            </div>
          </div>

          {loading ? (
            <p className="p-10 text-center text-sm text-slate-500">Memuat daftar IKSK...</p>
          ) : filtered.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">IKSK tidak ditemukan.</p>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
                  <tr>
                    <th className="w-20 px-4 py-3 text-center font-semibold">Nomor</th>
                    <th className="px-4 py-3 font-semibold">Nama IKSK</th>
                    <th className="w-64 px-4 py-3 font-semibold">Katim</th>
                    <th className="w-56 px-4 py-3 font-semibold">PIC pengampu</th>
                    <th className="w-64 px-4 py-3 text-center font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((i) => (
                    <tr key={i.id} className="align-top">
                      <td className="px-4 py-3 text-center text-base font-bold text-slate-700">{i.nomor}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{i.name}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {i.katim_names.length > 0 ? (
                          i.katim_names.join(", ")
                        ) : (
                          <span className="text-amber-700">Belum ada Katim</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {i.pics && i.pics.length > 0 ? (
                          i.pics.map((p) => p.name).join(", ")
                        ) : (
                          <span className="text-slate-400">Semua PIC</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(i)}
                            className="h-9 rounded-lg border border-[#005baa] px-3 text-sm font-semibold text-[#005baa] hover:bg-[#005baa]/5"
                          >
                            Ubah
                          </button>
                          {picReady && (
                            <button
                              type="button"
                              onClick={() => openPic(i)}
                              className="h-9 rounded-lg border border-[#005baa] px-3 text-sm font-semibold text-[#005baa] hover:bg-[#005baa]/5"
                            >
                              Atur PIC
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(i)}
                            className="h-9 rounded-lg border border-red-300 px-3 text-sm font-semibold text-red-700 hover:bg-red-50"
                          >
                            Hapus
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
      )}

      {/* Tambah / Ubah */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={handleSave} role="dialog" aria-modal="true" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="bg-[#014083] px-6 py-4 text-white">
              <h2 className="text-lg font-bold">{editing ? `Ubah IKSK ${editing.nomor}` : "Tambah IKSK"}</h2>
              <p className="text-sm text-white/80">Tahun {year}</p>
            </div>
            <div className="space-y-4 px-6 py-5">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-800">Nomor IKSK</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={formNomor}
                  onChange={(e) => setFormNomor(e.target.value)}
                  className="h-11 w-32 rounded-lg border border-slate-300 px-3 text-base font-semibold focus:border-[#005baa] focus:outline-none"
                />
                <span className="mt-1 block text-xs text-slate-500">Nomor tidak boleh sama dengan IKSK lain di tahun ini.</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-800">Nama IKSK</span>
                <textarea
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  rows={4}
                  maxLength={255}
                  placeholder="Contoh: Persentase sampel Sediaan Farmasi berisiko yang ditindaklanjuti sesuai ketentuan"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-800 focus:border-[#005baa] focus:outline-none"
                />
                <span className="block text-right text-xs text-slate-500">{formName.length}/255</span>
              </label>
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
                className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-11 rounded-lg bg-[#005baa] px-6 text-sm font-semibold text-white hover:bg-[#004b8d] disabled:bg-slate-300"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Konfirmasi hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div role="alertdialog" aria-modal="true" className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="bg-[#014083] px-6 py-4 text-white">
              <h2 className="text-lg font-bold">Hapus IKSK {deleteTarget.nomor} tahun {year}?</h2>
            </div>
            <div className="space-y-3 px-6 py-5 text-sm text-slate-700">
              <p>
                <strong>{deleteTarget.name}</strong> akan dihapus permanen dari tahun {year}. IKSK tahun lain tidak
                terpengaruh.
              </p>
              {(deleteTarget.katim_count > 0 || deleteTarget.tab_count > 0) && (
                <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-red-800">
                  ! IKSK ini masih terhubung dengan {deleteTarget.katim_count} Katim
                  {deleteTarget.tab_count > 0 && ` dan ${deleteTarget.tab_count} tab`}. Penempatan tersebut ikut dihapus.
                </p>
              )}
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="h-11 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700 disabled:bg-slate-300"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      <PicIkskModal
        open={picTarget !== null}
        ikskLabel={picTarget ? `IKSK ${picTarget.nomor}` : ""}
        year={year}
        candidates={picCandidates}
        selected={picTarget?.pics ?? []}
        saving={picSaving}
        error={picError}
        onClose={() => setPicTarget(null)}
        onSave={handleSavePic}
      />

      {year !== null && (
        <CopyYearModal
          open={copyOpen}
          toYear={year}
          years={years}
          endpoint={`${endpoint}/copy-year`}
          authQuery={authQuery}
          onClose={() => setCopyOpen(false)}
          onDone={(message) => {
            setCopyOpen(false);
            setSuccessMsg(message);
            fetchData(year);
          }}
        />
      )}
    </div>
  );
}
