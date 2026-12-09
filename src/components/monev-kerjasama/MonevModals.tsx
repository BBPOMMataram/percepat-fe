'use client';

import React, { useEffect, useState } from 'react';
import {
  InstansiItem,
  KerjasamaItem,
  ImplementasiItem,
  MonevUser,
} from './types';

/* -------------------------------------------------------------------------- */
/* Shared Modal Shell                                                         */
/* -------------------------------------------------------------------------- */

function ModalShell({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-[600px] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-[16px] font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 disabled:bg-slate-50 disabled:text-slate-400';
const labelCls = 'mb-1.5 block text-[12px] font-semibold text-slate-700';

/* -------------------------------------------------------------------------- */
/* Confirm Dialog (replaces blocking window.confirm)                          */
/* -------------------------------------------------------------------------- */

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Hapus',
  loading = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onCancel();
      }}
    >
      <div className="w-full max-w-[420px] rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div>
            <h4 className="text-[15px] font-bold text-slate-900">{title}</h4>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{message}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
          >
            {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal: Kerja Sama (MoU / PKS)                                              */
/* -------------------------------------------------------------------------- */

export function KerjasamaModal({
  open,
  initial,
  instansiList,
  submitting,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: Partial<KerjasamaItem> | null;
  instansiList: InstansiItem[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, any>, pdfFile: File | null) => void;
}) {
  const [form, setForm] = useState({
    id: '',
    nomor: '',
    jenis: 'MoU',
    instansi_id: '',
    judul: '',
    tgl_ttd: '',
    tgl_mulai: '',
    tgl_selesai: '',
    pic: '',
    tanpa_batas: false,
    file_ttd_id: '',
    file_ttd_nama: '',
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;
    setPdfFile(null);
    setForm({
      id: initial?.id || '',
      nomor: initial?.nomor || '',
      jenis: initial?.jenis || 'MoU',
      instansi_id: initial?.instansi_id || '',
      judul: initial?.judul || '',
      tgl_ttd: initial?.tgl_ttd || '',
      tgl_mulai: initial?.tgl_mulai || '',
      tgl_selesai: initial?.tgl_selesai || '',
      pic: initial?.pic || '',
      tanpa_batas: Boolean(initial?.tanpa_batas),
      file_ttd_id: initial?.file_ttd_id || '',
      file_ttd_nama: initial?.file_ttd_nama || '',
    });
  }, [open, initial]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(form, pdfFile);
  };

  return (
    <ModalShell
      open={open}
      title={form.id ? `Ubah Dokumen: ${form.nomor}` : 'Tambah Dokumen Kerja Sama'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="grid gap-4 p-6">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Nomor Dokumen *</label>
              <input
                required
                className={inputCls}
                placeholder="cth: HK.07.01..."
                value={form.nomor}
                onChange={(e) => setForm({ ...form, nomor: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Jenis Dokumen</label>
              <select
                className={inputCls}
                value={form.jenis}
                onChange={(e) => setForm({ ...form, jenis: e.target.value })}
              >
                <option value="MoU">MoU (Kesepahaman)</option>
                <option value="PKS">PKS (Perjanjian Kerja Sama)</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Instansi Mitra *</label>
              <select
                required
                className={inputCls}
                value={form.instansi_id}
                onChange={(e) => setForm({ ...form, instansi_id: e.target.value })}
              >
                <option value="">-- Pilih Instansi Mitra --</option>
                {instansiList.map((ins) => (
                  <option key={ins.id} value={ins.id}>
                    {ins.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Judul / Ruang Lingkup Kerja Sama *</label>
            <textarea
              required
              rows={2}
              className={inputCls}
              placeholder="Tentang sinergi pengawasan obat dan makanan..."
              value={form.judul}
              onChange={(e) => setForm({ ...form, judul: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Tanggal TTD</label>
              <input
                type="date"
                className={inputCls}
                value={form.tgl_ttd}
                onChange={(e) => setForm({ ...form, tgl_ttd: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Mulai (yyyy/mm/dd)</label>
              <input
                type="date"
                className={inputCls}
                value={form.tgl_mulai}
                onChange={(e) => setForm({ ...form, tgl_mulai: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Sampai (yyyy/mm/dd)</label>
              <input
                type="date"
                disabled={form.tanpa_batas}
                className={inputCls}
                value={form.tanpa_batas ? '' : form.tgl_selesai}
                onChange={(e) => setForm({ ...form, tgl_selesai: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>Naskah MoU / PKS (.pdf, maks 10MB)</label>
            <input
              type="file"
              accept=".pdf"
              className={inputCls}
              onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
            />
            <p className="mt-1 text-[11.5px] text-slate-500">
              {pdfFile
                ? `File baru dipilih: ${pdfFile.name}`
                : form.file_ttd_nama
                  ? `Naskah tersimpan: ${form.file_ttd_nama}`
                  : 'Belum ada naskah PDF.'}
            </p>
          </div>

          <div className="grid grid-cols-1 items-center gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Nama / Kontak PIC Mitra</label>
              <input
                className={inputCls}
                placeholder="cth: Dr. Ahmad / 08123456789"
                value={form.pic}
                onChange={(e) => setForm({ ...form, pic: e.target.value })}
              />
            </div>
            <div className="pt-2 sm:pt-5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded accent-emerald-600"
                  checked={form.tanpa_batas}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      tanpa_batas: e.target.checked,
                      tgl_selesai: e.target.checked ? '' : form.tgl_selesai,
                    })
                  }
                />
                <span>Berlaku tanpa batas waktu</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 rounded-b-2xl border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
            {submitting ? 'Menyimpan...' : 'Simpan Dokumen'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal: Implementasi                                                        */
/* -------------------------------------------------------------------------- */

export function ImplementasiModal({
  open,
  initial,
  kerjasamaList,
  instansiList,
  submitting,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: Partial<ImplementasiItem> | null;
  kerjasamaList: KerjasamaItem[];
  instansiList: InstansiItem[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, any>, buktiFile: File | null) => void;
}) {
  const [filterIns, setFilterIns] = useState('');
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    id: '',
    kerjasama_id: '',
    tanggal: '',
    kegiatan: '',
    realisasi: '',
    hasil: '',
    evaluasi: '',
    bukti_id: '',
    bukti_nama: '',
  });

  useEffect(() => {
    if (!open) return;
    setFilterIns('');
    setBuktiFile(null);
    setForm({
      id: initial?.id || '',
      kerjasama_id: initial?.kerjasama_id || '',
      tanggal: initial?.tanggal || '',
      kegiatan: initial?.kegiatan || '',
      realisasi: initial?.realisasi || '',
      hasil: initial?.hasil || '',
      evaluasi: initial?.evaluasi || '',
      bukti_id: initial?.bukti_id || '',
      bukti_nama: initial?.bukti_nama || '',
    });
  }, [open, initial]);

  const filteredKs = filterIns
    ? kerjasamaList.filter((k) => k.instansi_id === filterIns)
    : kerjasamaList;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(form, buktiFile);
  };

  return (
    <ModalShell
      open={open}
      title={
        form.id
          ? `Ubah Implementasi: ${(form.kegiatan || '').slice(0, 36)}`
          : 'Catat Implementasi Kegiatan'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <div className="grid gap-4 p-6">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Filter Instansi</label>
              <select
                className={inputCls}
                value={filterIns}
                onChange={(e) => setFilterIns(e.target.value)}
              >
                <option value="">Semua instansi</option>
                {instansiList.map((ins) => (
                  <option key={ins.id} value={ins.id}>
                    {ins.nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Terkait MoU / PKS *</label>
              <select
                required
                className={inputCls}
                value={form.kerjasama_id}
                onChange={(e) => setForm({ ...form, kerjasama_id: e.target.value })}
              >
                <option value="">-- Pilih Kerja Sama --</option>
                {filteredKs.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.judul}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Tanggal Kegiatan *</label>
            <input
              type="date"
              required
              className={inputCls}
              value={form.tanggal}
              onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
            />
          </div>

          <div>
            <label className={labelCls}>Nama Kegiatan *</label>
            <input
              required
              className={inputCls}
              placeholder="cth: Kuliah Tamu Keamanan Pangan bagi Mahasiswa..."
              value={form.kegiatan}
              onChange={(e) => setForm({ ...form, kegiatan: e.target.value })}
            />
          </div>

          <div>
            <label className={labelCls}>Nilai Realisasi (isi manual)</label>
            <input
              className={inputCls}
              placeholder="cth: 120 peserta / 100%"
              value={form.realisasi}
              onChange={(e) => setForm({ ...form, realisasi: e.target.value })}
            />
          </div>

          <div>
            <label className={labelCls}>Ringkasan Hasil</label>
            <textarea
              rows={2}
              className={inputCls}
              placeholder="Hasil yang dicapai..."
              value={form.hasil}
              onChange={(e) => setForm({ ...form, hasil: e.target.value })}
            />
          </div>

          <div>
            <label className={labelCls}>Evaluasi / Tindak Lanjut</label>
            <textarea
              rows={2}
              className={inputCls}
              placeholder="Evaluasi dan tindak lanjut..."
              value={form.evaluasi}
              onChange={(e) => setForm({ ...form, evaluasi: e.target.value })}
            />
          </div>

          <div>
            <label className={labelCls}>Unggah Bukti (PDF / JPG / PNG, maks 10MB)</label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className={inputCls}
              onChange={(e) => setBuktiFile(e.target.files?.[0] || null)}
            />
            {form.bukti_nama && !buktiFile && (
              <p className="mt-1 text-[11.5px] text-slate-500">
                Bukti tersimpan: {form.bukti_nama}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2.5 rounded-b-2xl border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
            {submitting ? 'Menyimpan...' : 'Simpan Realisasi'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal: Instansi Mitra                                                      */
/* -------------------------------------------------------------------------- */

export function InstansiModal({
  open,
  initial,
  submitting,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: Partial<InstansiItem> | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: { id: string; nama: string; jenis: string; kontak: string }) => void;
}) {
  const [form, setForm] = useState({
    id: '',
    nama: '',
    jenis: 'Pemda',
    kontak: '',
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      id: initial?.id || '',
      nama: initial?.nama || '',
      jenis: initial?.jenis || 'Pemda',
      kontak: initial?.kontak || '',
    });
  }, [open, initial]);

  return (
    <ModalShell
      open={open}
      title={form.id ? `Ubah Mitra: ${form.nama}` : 'Tambah Instansi Mitra'}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(form);
        }}
      >
        <div className="grid gap-4 p-6">
          <div>
            <label className={labelCls}>Nama Instansi Mitra *</label>
            <input
              required
              className={inputCls}
              placeholder="cth: Universitas Mataram"
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Kategori Instansi</label>
              <select
                className={inputCls}
                value={form.jenis}
                onChange={(e) => setForm({ ...form, jenis: e.target.value })}
              >
                <option value="Pemda">Pemerintah Daerah (Pemda)</option>
                <option value="Kampus">Perguruan Tinggi (Kampus)</option>
                <option value="Profesi">Organisasi Profesi</option>
                <option value="Vertikal">Instansi Vertikal</option>
                <option value="Lainnya">Lainnya / Swasta</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Kontak / Narahubung</label>
              <input
                className={inputCls}
                placeholder="No Telp / Email resmi"
                value={form.kontak}
                onChange={(e) => setForm({ ...form, kontak: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 rounded-b-2xl border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
            {submitting ? 'Menyimpan...' : 'Simpan Mitra'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal: Dokumen Pendukung                                                   */
/* -------------------------------------------------------------------------- */

export function DokumenModal({
  open,
  kerjasamaList,
  submitting,
  statusText,
  onClose,
  onSubmit,
}: {
  open: boolean;
  kerjasamaList: KerjasamaItem[];
  submitting: boolean;
  statusText: string;
  onClose: () => void;
  onSubmit: (kerjasama_id: string, kategori: string, file: File) => void;
}) {
  const [kerjasamaId, setKerjasamaId] = useState('');
  const [kategori, setKategori] = useState('draft');
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (!open) return;
    setKerjasamaId('');
    setKategori('draft');
    setFile(null);
  }, [open]);

  return (
    <ModalShell open={open} title="Unggah Dokumen Pendukung" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!file) return;
          onSubmit(kerjasamaId, kategori, file);
        }}
      >
        <div className="grid gap-4 p-6">
          <div>
            <label className={labelCls}>Pilih Kerja Sama *</label>
            <select
              required
              className={inputCls}
              value={kerjasamaId}
              onChange={(e) => setKerjasamaId(e.target.value)}
            >
              <option value="">-- Pilih Kerja Sama --</option>
              {kerjasamaList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.judul}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Kategori Dokumen</label>
              <select
                className={inputCls}
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
              >
                <option value="draft">Draft Naskah</option>
                <option value="reviu">Reviu / Telaah Hukum</option>
                <option value="kajian">Kajian Urgensi</option>
                <option value="renaksi">Rencana Aksi</option>
                <option value="surat">Surat Menyurat</option>
                <option value="naskah_ttd">Naskah Asli TTD (Scan)</option>
                <option value="laporan_ttd">Laporan TTD</option>
                <option value="dokumentasi">Foto & Dokumentasi</option>
                <option value="monev">Laporan Monev</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Pilih Berkas *</label>
              <input
                type="file"
                required
                accept=".pdf,.jpg,.jpeg,.png"
                className={inputCls}
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>
          </div>

          {statusText && (
            <p className="text-[12px] font-semibold text-emerald-700">{statusText}</p>
          )}
        </div>

        <div className="flex justify-end gap-2.5 rounded-b-2xl border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting || !file}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
            {submitting ? 'Mengunggah...' : 'Unggah ke Drive'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal: Pengguna (Admin)                                                    */
/* -------------------------------------------------------------------------- */

export function UserModal({
  open,
  initial,
  instansiList,
  submitting,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: Partial<MonevUser> | null;
  instansiList: InstansiItem[];
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    username: string;
    password: string;
    role: string;
    instansi_id: string;
    nama: string;
  }) => void;
}) {
  const isEdit = Boolean(initial?.username);
  const [form, setForm] = useState({
    username: '',
    password: '',
    role: 'petugas',
    instansi_id: '',
    nama: '',
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      username: initial?.username || '',
      password: '',
      role: initial?.role || 'petugas',
      instansi_id: initial?.instansi_id || '',
      nama: initial?.nama || '',
    });
  }, [open, initial]);

  return (
    <ModalShell
      open={open}
      title={isEdit ? `Ubah Akun: ${form.username}` : 'Tambah Pengguna'}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ ...form, username: form.username.trim() });
        }}
      >
        <div className="grid gap-4 p-6">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Username *</label>
              <input
                required
                readOnly={isEdit}
                className={`${inputCls} ${isEdit ? 'bg-slate-50 text-slate-500' : ''}`}
                placeholder="cth: petugas_subbag"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Kata Sandi Baru</label>
              <input
                className={inputCls}
                placeholder="Kosongkan jika tak diubah"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Role Akses</label>
              <select
                className={inputCls}
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="petugas">Petugas</option>
                <option value="ketua">Ketua Tim</option>
                <option value="admin">Administrator</option>
                <option value="user">Mitra Eksternal (User)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Nama Lengkap</label>
              <input
                className={inputCls}
                placeholder="Nama lengkap petugas / PIC"
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Instansi Mitra (Wajib untuk role User)</label>
              <select
                className={inputCls}
                value={form.instansi_id}
                onChange={(e) => setForm({ ...form, instansi_id: e.target.value })}
              >
                <option value="">-- Khusus role User --</option>
                {instansiList.map((ins) => (
                  <option key={ins.id} value={ins.id}>
                    {ins.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 rounded-b-2xl border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
            {submitting ? 'Menyimpan...' : 'Simpan Pengguna'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
