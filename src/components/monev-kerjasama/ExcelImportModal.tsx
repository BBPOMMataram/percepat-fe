'use client';

import React, { useEffect, useRef, useState } from 'react';
import { InstansiItem, KerjasamaItem, MonevRole } from './types';
import { ParsedMouRow, parseMouExcelFile } from './excelImport';
import { fileToDataUrl, monevApi } from './api';

interface ExcelImportModalProps {
  open: boolean;
  token: string;
  role: MonevRole;
  existingInstansi: InstansiItem[];
  existingKerjasama: KerjasamaItem[];
  onClose: () => void;
  onSuccess: (summary: { instansiAdded: number; kerjasamaAdded: number; rlAdded: number }) => void;
  onError: (msg: string) => void;
}

export default function ExcelImportModal({
  open,
  token,
  role,
  existingInstansi,
  existingKerjasama,
  onClose,
  onSuccess,
  onError,
}: ExcelImportModalProps) {
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ParsedMouRow[]>([]);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [parseError, setParseError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setFileName('');
    setRows([]);
    setParseError('');
    setProgressText('');
    setParsing(false);
    setImporting(false);
  }, [open]);

  if (!open) return null;

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setParseError('');
    setParsing(true);
    setFileName(file.name);
    try {
      const parsed = await parseMouExcelFile(file, existingInstansi, existingKerjasama);
      if (!parsed.length) {
        setParseError(
          'Tidak ditemukan baris data MoU/PKS yang valid. Pastikan file memiliki kolom "Mitra Kerja Sama" dan "Judul Kerja Sama".',
        );
        setRows([]);
      } else {
        setRows(parsed);
      }
    } catch (err: any) {
      setParseError(`Gagal membaca file Excel: ${err?.message || err}`);
      setRows([]);
    } finally {
      setParsing(false);
    }
  };

  const selectedRows = rows.filter((r) => r.selected);

  const updateRow = (rowKey: string, patch: Partial<ParsedMouRow>) => {
    setRows((prev) => prev.map((r) => (r.rowKey === rowKey ? { ...r, ...patch } : r)));
  };

  const toggleAll = (checked: boolean) => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: checked })));
  };

  const handleImport = async () => {
    if (!selectedRows.length) return;
    setImporting(true);
    setProgressText('Menyiapkan data impor...');

    try {
      const stamp = Date.now().toString(36).toUpperCase();
      const newInstansiMap = new Map<
        string,
        { id: string; nama: string; jenis: string; kontak: string }
      >();

      // Resolve instansi IDs (reuse existing or generate new)
      const resolvedRows = selectedRows.map((row, idx) => {
        const key = row.mitraNama.toLowerCase().trim();
        let instansiId = row.existingInstansiId || '';
        if (!instansiId) {
          const pending = newInstansiMap.get(key);
          if (pending) {
            instansiId = pending.id;
          } else {
            instansiId = `INS-${stamp}-${idx + 1}`;
            newInstansiMap.set(key, {
              id: instansiId,
              nama: row.mitraNama,
              jenis: row.mitraKategori,
              kontak: row.pic || '',
            });
          }
        }
        return {
          ...row,
          resolvedInstansiId: instansiId,
          ksId: `KS-${stamp}-${idx + 1}`,
          rlId: `RL-${stamp}-${idx + 1}`,
        };
      });

      const instansiToCreate = Array.from(newInstansiMap.values());

      const uploadRowPdf = async (
        file: File,
        idxLabel: string,
      ): Promise<{ drive_id: string; nama: string }> => {
        setProgressText(`Mengunggah PDF ${idxLabel}: ${file.name}...`);
        const b64 = await fileToDataUrl(file);
        const up = await monevApi(
          'upload',
          { nama: file.name, mime: 'application/pdf', base64: b64 },
          token,
        );
        if (!up.ok || !up.drive_id) {
          throw new Error(up.error || `Gagal unggah PDF ${file.name}`);
        }
        return { drive_id: up.drive_id, nama: up.nama || file.name };
      };

      if (role === 'admin') {
        // 1. Fast batch import for instansi, kerjasama, and ruanglingkup
        setProgressText(
          `Mengimpor ${instansiToCreate.length} mitra baru & ${resolvedRows.length} dokumen MoU/PKS...`,
        );

        const kerjasamaPayload = resolvedRows.map((r) => ({
          id: r.ksId,
          nomor: r.nomor,
          judul: r.judul,
          jenis: r.jenis,
          instansi_id: r.resolvedInstansiId,
          tgl_ttd: r.tglTtd || '',
          tgl_mulai: r.tglMulai || '',
          tgl_selesai: r.tanpaBatas ? '' : r.tglSelesai || '',
          tanpa_batas: r.tanpaBatas ? 'YA' : '',
          pic: r.pic || '',
        }));

        const rlPayload = resolvedRows
          .filter((r) => r.ruangLingkup)
          .map((r) => ({
            id: r.rlId,
            kerjasama_id: r.ksId,
            ruang_lingkup: r.ruangLingkup,
            rencana_kegiatan: '',
            indikator: '',
            target_outcome: '',
          }));

        const res = await monevApi(
          'bulk_import',
          {
            instansi: instansiToCreate,
            kerjasama: kerjasamaPayload,
            ruanglingkup: rlPayload,
          },
          token,
        );

        if (!res.ok) {
          throw new Error(res.error || 'Gagal mengimpor data ke server.');
        }

        // 2. Upload & attach PDFs for rows that have a PDF selected
        // (bulk_import in Code.gs leaves file_ttd_id blank, so we update via save_kerjasama)
        const rowsWithPdf = resolvedRows.filter((r) => Boolean(r.pdfFile));
        for (let i = 0; i < rowsWithPdf.length; i++) {
          const row = rowsWithPdf[i];
          const uploaded = await uploadRowPdf(
            row.pdfFile!,
            `(${i + 1}/${rowsWithPdf.length})`,
          );
          setProgressText(`Menautkan PDF ke ${row.nomor}...`);
          const rUpd = await monevApi(
            'save_kerjasama',
            {
              data: {
                id: row.ksId,
                nomor: row.nomor,
                jenis: row.jenis,
                instansi_id: row.resolvedInstansiId,
                judul: row.judul,
                tgl_ttd: row.tglTtd || '',
                tgl_mulai: row.tglMulai || '',
                tgl_selesai: row.tanpaBatas ? '' : row.tglSelesai || '',
                tanpa_batas: row.tanpaBatas,
                pic: row.pic || '',
                file_ttd_id: uploaded.drive_id,
                file_ttd_nama: uploaded.nama,
              },
            },
            token,
          );
          if (!rUpd.ok) {
            throw new Error(rUpd.error || `Gagal menautkan PDF ke ${row.nomor}`);
          }
        }

        const imp = res.imported || {};
        onSuccess({
          instansiAdded: Number(imp.instansi || instansiToCreate.length),
          kerjasamaAdded: Number(imp.kerjasama || kerjasamaPayload.length),
          rlAdded: Number(imp.ruanglingkup || rlPayload.length),
        });
      } else {
        // Non-admin (ketua): sequential save_instansi -> upload PDF (if any) -> save_kerjasama -> save_ruanglingkup
        const createdInsIdMap = new Map<string, string>();
        let insCount = 0;
        let ksCount = 0;
        let rlCount = 0;

        for (let i = 0; i < instansiToCreate.length; i++) {
          const ins = instansiToCreate[i];
          setProgressText(
            `Menambahkan mitra (${i + 1}/${instansiToCreate.length}): ${ins.nama}...`,
          );
          const rIns = await monevApi(
            'save_instansi',
            { data: { nama: ins.nama, jenis: ins.jenis, kontak: ins.kontak } },
            token,
          );
          if (!rIns.ok) throw new Error(rIns.error || `Gagal simpan instansi ${ins.nama}`);
          createdInsIdMap.set(ins.id, (rIns as any).id || ins.id);
          insCount++;
        }

        for (let i = 0; i < resolvedRows.length; i++) {
          const row = resolvedRows[i];
          const finalInsId =
            createdInsIdMap.get(row.resolvedInstansiId) || row.resolvedInstansiId;

          let fileTtdId = '';
          let fileTtdNama = '';
          if (row.pdfFile) {
            const uploaded = await uploadRowPdf(
              row.pdfFile,
              `(${i + 1}/${resolvedRows.length})`,
            );
            fileTtdId = uploaded.drive_id;
            fileTtdNama = uploaded.nama;
          }

          setProgressText(
            `Menyimpan MoU/PKS (${i + 1}/${resolvedRows.length}): ${row.mitraNama}...`,
          );
          const rKs = await monevApi(
            'save_kerjasama',
            {
              data: {
                nomor: row.nomor,
                jenis: row.jenis,
                instansi_id: finalInsId,
                judul: row.judul,
                tgl_ttd: row.tglTtd || '',
                tgl_mulai: row.tglMulai || '',
                tgl_selesai: row.tanpaBatas ? '' : row.tglSelesai || '',
                tanpa_batas: row.tanpaBatas,
                pic: row.pic || '',
                file_ttd_id: fileTtdId,
                file_ttd_nama: fileTtdNama,
              },
            },
            token,
          );
          if (!rKs.ok) throw new Error(rKs.error || `Gagal simpan ${row.nomor}`);
          ksCount++;

          const newKsId = (rKs as any).id;
          if (row.ruangLingkup && newKsId) {
            const rRl = await monevApi(
              'save_ruanglingkup',
              { data: { kerjasama_id: newKsId, ruang_lingkup: row.ruangLingkup } },
              token,
            );
            if (rRl.ok) rlCount++;
          }
        }

        onSuccess({ instansiAdded: insCount, kerjasamaAdded: ksCount, rlAdded: rlCount });
      }
    } catch (err: any) {
      onError(err?.message || 'Gagal mengimpor data Excel.');
    } finally {
      setImporting(false);
      setProgressText('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !importing) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-[16px] font-bold text-slate-900">
              Impor Data MoU & PKS dari Excel (.xlsx)
            </h3>
            <p className="mt-0.5 text-[12px] text-slate-500">
              Unggah file Excel daftar MoU/PKS, tinjau atau sunting hasil pembacaan, lalu simpan sekaligus ke Google Sheet.
            </p>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!importing) handleFile(e.dataTransfer.files?.[0] || null);
            }}
            className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-6 text-center transition hover:border-emerald-500 hover:bg-emerald-50/30"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0] || null)}
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <p className="mt-2.5 text-[13.5px] font-semibold text-slate-800">
              {fileName ? `File terpilih: ${fileName}` : 'Pilih atau seret file Excel (.xlsx / .xls / .csv)'}
            </p>
            <p className="mt-1 text-[12px] text-slate-500">
              Otomatis membaca kolom Mitra Kerja Sama, Judul, Ruang Lingkup, Tanggal Mulai &amp; Selesai (termasuk format tanggal Indonesia).
            </p>
            <button
              type="button"
              disabled={parsing || importing}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-[12.5px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              {parsing ? 'Membaca file...' : fileName ? 'Ganti File' : 'Pilih File Excel'}
            </button>
          </div>

          {parseError && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-[12.5px] font-medium text-rose-800">
              {parseError}
            </div>
          )}

          {/* Preview Table */}
          {rows.length > 0 && (
            <div className="mt-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[13px] font-bold text-slate-800">
                  Preview Data Terbaca ({selectedRows.length} dari {rows.length} baris dipilih)
                </div>
                <div className="flex items-center gap-3 text-[11.5px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Mitra baru otomatis dibuat
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Duplikat otomatis tidak dicentang
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-[12px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="w-9 px-3 py-2.5 text-center">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-emerald-600"
                          checked={rows.length > 0 && selectedRows.length === rows.length}
                          onChange={(e) => toggleAll(e.target.checked)}
                        />
                      </th>
                      <th className="px-3 py-2.5">Nomor Surat &amp; Jenis</th>
                      <th className="px-3 py-2.5">Instansi Mitra &amp; PIC</th>
                      <th className="px-3 py-2.5">Judul Kerja Sama</th>
                      <th className="px-3 py-2.5">Tanggal (TTD / Mulai / Selesai)</th>
                      <th className="px-3 py-2.5">Naskah PDF</th>
                      <th className="px-3 py-2.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((r) => (
                      <tr
                        key={r.rowKey}
                        className={`transition ${
                          r.selected ? 'bg-white' : 'bg-slate-50/70 opacity-65'
                        }`}
                      >
                        <td className="px-3 py-2.5 text-center align-top">
                          <input
                            type="checkbox"
                            className="mt-1 h-4 w-4 accent-emerald-600"
                            checked={r.selected}
                            onChange={(e) => updateRow(r.rowKey, { selected: e.target.checked })}
                          />
                        </td>
                        <td className="min-w-[155px] px-3 py-2.5 align-top">
                          <input
                            type="text"
                            placeholder="Nomor surat / MoU..."
                            value={r.nomor}
                            onChange={(e) => updateRow(r.rowKey, { nomor: e.target.value })}
                            className="w-full rounded border border-slate-200 px-2 py-1 text-[12px] font-semibold text-slate-800 outline-none focus:border-emerald-600"
                          />
                          <select
                            value={r.jenis}
                            onChange={(e) =>
                              updateRow(r.rowKey, { jenis: e.target.value as 'MoU' | 'PKS' })
                            }
                            className="mt-1.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-[11.5px] font-semibold text-slate-700 outline-none focus:border-emerald-600"
                          >
                            <option value="MoU">MoU</option>
                            <option value="PKS">PKS</option>
                          </select>
                        </td>
                        <td className="min-w-[200px] px-3 py-2.5 align-top">
                          <div className="font-semibold text-slate-900">{r.mitraNama}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {r.existingInstansiId ? (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
                                Mitra terdaftar
                              </span>
                            ) : (
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                + Mitra baru
                              </span>
                            )}
                            {!r.existingInstansiId && (
                              <select
                                value={r.mitraKategori}
                                onChange={(e) =>
                                  updateRow(r.rowKey, {
                                    mitraKategori: e.target
                                      .value as ParsedMouRow['mitraKategori'],
                                  })
                                }
                                className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10.5px] text-slate-700"
                              >
                                <option value="Pemda">Pemda</option>
                                <option value="Kampus">Kampus</option>
                                <option value="Profesi">Profesi</option>
                                <option value="Vertikal">Vertikal</option>
                                <option value="Lainnya">Lainnya</option>
                              </select>
                            )}
                          </div>
                          <input
                            type="text"
                            placeholder="Nama / Kontak PIC mitra..."
                            value={r.pic}
                            onChange={(e) => updateRow(r.rowKey, { pic: e.target.value })}
                            className="mt-2 w-full rounded border border-slate-200 px-2 py-1 text-[11.5px] text-slate-700 outline-none focus:border-emerald-600"
                          />
                        </td>
                        <td className="min-w-[210px] px-3 py-2.5 align-top">
                          <div className="text-slate-800">{r.judul}</div>
                          {r.ruangLingkup && (
                            <div className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                              Ruang lingkup: {r.ruangLingkup}
                            </div>
                          )}
                        </td>
                        <td className="min-w-[185px] px-3 py-2.5 align-top">
                          <div className="grid gap-1.5">
                            <label className="flex items-center justify-between gap-1.5 text-[10.5px] font-semibold text-slate-500">
                              <span>TTD</span>
                              <input
                                type="date"
                                value={r.tglTtd}
                                onChange={(e) => updateRow(r.rowKey, { tglTtd: e.target.value })}
                                className="w-[130px] rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-normal text-slate-800 outline-none focus:border-emerald-600"
                              />
                            </label>
                            <label className="flex items-center justify-between gap-1.5 text-[10.5px] font-semibold text-slate-500">
                              <span>Mulai</span>
                              <input
                                type="date"
                                value={r.tglMulai}
                                onChange={(e) => updateRow(r.rowKey, { tglMulai: e.target.value })}
                                className="w-[130px] rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-normal text-slate-800 outline-none focus:border-emerald-600"
                              />
                            </label>
                            <label className="flex items-center justify-between gap-1.5 text-[10.5px] font-semibold text-slate-500">
                              <span>Selesai</span>
                              <input
                                type="date"
                                disabled={r.tanpaBatas}
                                value={r.tanpaBatas ? '' : r.tglSelesai}
                                onChange={(e) =>
                                  updateRow(r.rowKey, { tglSelesai: e.target.value })
                                }
                                className="w-[130px] rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-normal text-slate-800 outline-none focus:border-emerald-600 disabled:bg-slate-100"
                              />
                            </label>
                            <label className="flex cursor-pointer items-center gap-1.5 text-[10.5px] text-slate-600">
                              <input
                                type="checkbox"
                                className="accent-emerald-600"
                                checked={r.tanpaBatas}
                                onChange={(e) =>
                                  updateRow(r.rowKey, {
                                    tanpaBatas: e.target.checked,
                                    tglSelesai: e.target.checked ? '' : r.tglSelesai,
                                  })
                                }
                              />
                              <span>Tanpa batas waktu</span>
                            </label>
                          </div>
                        </td>
                        <td className="min-w-[175px] px-3 py-2.5 align-top">
                          {r.pdfFile ? (
                            <div className="flex items-center justify-between gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800">
                              <span className="truncate" title={r.pdfFile.name}>
                                {r.pdfFile.name}
                              </span>
                              <button
                                type="button"
                                disabled={importing}
                                onClick={() => updateRow(r.rowKey, { pdfFile: null })}
                                title="Hapus pilihan PDF"
                                className="shrink-0 text-emerald-700 hover:text-rose-600"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700">
                              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                              </svg>
                              <span>Upload PDF</span>
                              <input
                                type="file"
                                accept=".pdf"
                                disabled={importing}
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null;
                                  if (!f) return;
                                  if (!/\.pdf$/i.test(f.name)) {
                                    onError('Naskah harus berformat .pdf');
                                    e.target.value = '';
                                    return;
                                  }
                                  if (f.size > 10 * 1024 * 1024) {
                                    onError('Ukuran PDF maksimal 10MB');
                                    e.target.value = '';
                                    return;
                                  }
                                  updateRow(r.rowKey, { pdfFile: f });
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          )}
                          {r.dokumenNama && !r.pdfFile && (
                            <div
                              className="mt-1 max-w-[170px] truncate text-[10.5px] text-slate-400"
                              title={`Referensi Excel: ${r.dokumenNama}`}
                            >
                              {r.dokumenNama}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center align-top">
                          {r.isDuplicate ? (
                            <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                              Sudah Ada
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                              Siap Impor
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <div className="text-[12px] font-medium text-slate-600">
            {progressText ||
              (rows.length > 0
                ? 'Anda bisa mengubah Nomor, Jenis, atau Tanggal sebelum klik Impor.'
                : 'Mendukung format Daftar MoU Badan POM (.xlsx)')}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={importing}
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={importing || selectedRows.length === 0}
              onClick={handleImport}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-[12.5px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {importing && (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              )}
              {importing
                ? 'Mengimpor...'
                : `Impor ${selectedRows.length} Data Terpilih`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
