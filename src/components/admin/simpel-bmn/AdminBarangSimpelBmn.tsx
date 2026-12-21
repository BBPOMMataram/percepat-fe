"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/utils/api";
import PaginationBar from "@/components/common/PaginationBar";
import { ArrowLeftRight, Eye, FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload, X } from "lucide-react";
import * as XLSX from "xlsx";

const SIMPEL_URL = process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN;

interface BarangItem {
    id: number;
    parent_id?: number | null;
    kode: string;
    nama: string;
    nup: number;
    kondisi: string;
    merk: string;
    tipe: string;
    tanggal_perolehan: string;
    nilai_perolehan: string | number;
    lokasi?: string | null;
    nomor_ruangan?: string | null;
    is_selectable?: boolean;
    kode_register?: string | null;
    ruangans_count?: number;
    parent?: { id: number; kode: string; nama: string; nup: number } | null;
}

interface BarangForm {
    kode: string;
    nama: string;
    nup: string;
    kondisi: string;
    merk: string;
    tipe: string;
    tanggal_perolehan: string;
    nilai_perolehan: string;
    lokasi: string;
    nomor_ruangan: string;
    kode_register: string;
    parent_id: string;
    is_selectable: boolean;
}

const emptyForm: BarangForm = {
    kode: "",
    nama: "",
    nup: "1",
    kondisi: "Baik",
    merk: "-",
    tipe: "-",
    tanggal_perolehan: new Date().toISOString().slice(0, 10),
    nilai_perolehan: "0",
    lokasi: "",
    nomor_ruangan: "",
    kode_register: "",
    parent_id: "",
    is_selectable: true,
};

interface ImportPreviewRow {
    rowNo: number;
    kode: string;
    nup: number;
    nama: string;
    merk: string;
    tipe: string;
    kondisi: string;
    tanggal_perolehan: string;
    nilai_perolehan: number;
    lokasi: string;
    kode_register: string;
    bucket: "new" | "duplicate";
    originDuplicate: boolean;
    reason?: string;
}

function normalizeHeaderKey(key: string): string {
    return key
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
}

function formatExcelDate(raw: any): string {
    if (raw === null || raw === undefined || raw === "" || raw === "-") return "-";
    if (typeof raw === "number" && raw > 10000) {
        const parsed = XLSX.SSF.parse_date_code(raw);
        if (parsed) {
            const mm = String(parsed.m).padStart(2, "0");
            const dd = String(parsed.d).padStart(2, "0");
            return `${parsed.y}-${mm}-${dd}`;
        }
    }
    return String(raw).trim();
}

export default function AdminBarangSimpelBmn() {
    const [items, setItems] = useState<BarangItem[]>([]);
    const [parents, setParents] = useState<{ id: number; kode: string; nama: string; nup: number }[]>([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [total, setTotal] = useState(0);

    const [searchBy, setSearchBy] = useState("nama");
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");

    const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<BarangItem | null>(null);
    const [viewing, setViewing] = useState<BarangItem | null>(null);
    const [form, setForm] = useState<BarangForm>({ ...emptyForm });
    const [saving, setSaving] = useState(false);

    // Modal Import Excel (dengan 2 tab Preview: Data Baru & Data Duplikat + tombol pindah)
    const [importOpen, setImportOpen] = useState(false);
    const [importFile, setImportFile] = useState<File | null>(null);
    const [importRows, setImportRows] = useState<ImportPreviewRow[]>([]);
    const [importMeta, setImportMeta] = useState<{ totalRaw: number; invalidCount: number }>({
        totalRaw: 0,
        invalidCount: 0,
    });
    const [previewTab, setPreviewTab] = useState<"new" | "duplicate">("new");
    const [previewSearch, setPreviewSearch] = useState("");
    const [previewPage, setPreviewPage] = useState(1);
    const [parsingPreview, setParsingPreview] = useState(false);
    const [importing, setImporting] = useState(false);
    const [importProgress, setImportProgress] = useState("");

    const notify = (ok: boolean, text: string) => {
        setFlash({ ok, text });
        setTimeout(() => setFlash(null), 4000);
    };

    const fetchBarangs = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`${SIMPEL_URL}/api/admin/barangs`, {
                params: {
                    page,
                    per_page: perPage,
                    search_by: searchBy,
                    type: typeFilter,
                    ...(search ? { search } : {}),
                },
            });
            setItems(Array.isArray(res.data?.data) ? res.data.data : []);
            setTotal(Number(res.data?.total || 0));
        } catch (err: any) {
            console.error(err);
            notify(false, err?.response?.data?.message || "Gagal memuat data barang.");
        } finally {
            setLoading(false);
        }
    }, [page, perPage, searchBy, search, typeFilter]);

    useEffect(() => {
        fetchBarangs();
    }, [fetchBarangs]);

    const loadParents = async () => {
        try {
            const res = await api.get(`${SIMPEL_URL}/api/admin/barangs/parents`);
            setParents(Array.isArray(res.data?.data) ? res.data.data : []);
        } catch {
            // ignore
        }
    };

    const openCreate = () => {
        setEditing(null);
        setForm({ ...emptyForm });
        setModalOpen(true);
        loadParents();
    };

    const openEdit = (item: BarangItem) => {
        setEditing(item);
        setForm({
            kode: item.kode || "",
            nama: item.nama || "",
            nup: String(item.nup ?? 1),
            kondisi: item.kondisi || "Baik",
            merk: item.merk || "-",
            tipe: item.tipe || "-",
            tanggal_perolehan: item.tanggal_perolehan
                ? String(item.tanggal_perolehan).slice(0, 10)
                : new Date().toISOString().slice(0, 10),
            nilai_perolehan: String(item.nilai_perolehan ?? 0),
            lokasi: item.lokasi || "",
            nomor_ruangan: item.nomor_ruangan || "",
            kode_register: item.kode_register || "",
            parent_id: item.parent_id ? String(item.parent_id) : "",
            is_selectable: item.is_selectable !== false,
        });
        setModalOpen(true);
        loadParents();
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                ...form,
                nup: Number(form.nup || 0),
                nilai_perolehan: Number(form.nilai_perolehan || 0),
                parent_id: form.parent_id ? Number(form.parent_id) : null,
                nomor_ruangan: form.nomor_ruangan.trim() || null,
                lokasi: form.lokasi.trim() || null,
            };
            if (editing) {
                const res = await api.put(`${SIMPEL_URL}/api/admin/barangs/${editing.id}`, payload);
                notify(true, res.data?.message || "Data Barang berhasil diubah!");
            } else {
                const res = await api.post(`${SIMPEL_URL}/api/admin/barangs`, payload);
                notify(true, res.data?.message || "Data Barang berhasil ditambahkan!");
            }
            setModalOpen(false);
            fetchBarangs();
        } catch (err: any) {
            const errs = err?.response?.data?.errors;
            const firstErr = errs ? Object.values(errs)?.[0] : null;
            notify(
                false,
                (Array.isArray(firstErr) ? String(firstErr[0]) : null) ||
                    err?.response?.data?.message ||
                    "Gagal menyimpan data barang."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (item: BarangItem) => {
        if (!window.confirm(`Apakah Anda yakin ingin menghapus "${item.nama}"?`)) return;
        try {
            const res = await api.delete(`${SIMPEL_URL}/api/admin/barangs/${item.id}`);
            notify(true, res.data?.message || "Data Barang berhasil dihapus.");
            fetchBarangs();
        } catch (err: any) {
            notify(false, err?.response?.data?.message || "Gagal menghapus data barang.");
        }
    };

    const resetImportModal = () => {
        setImportFile(null);
        setImportRows([]);
        setImportMeta({ totalRaw: 0, invalidCount: 0 });
        setPreviewTab("new");
        setPreviewSearch("");
        setPreviewPage(1);
        setParsingPreview(false);
        setImportProgress("");
    };

    const newRows = useMemo(
        () => importRows.filter((r) => r.bucket === "new"),
        [importRows]
    );
    const duplicateRows = useMemo(
        () => importRows.filter((r) => r.bucket === "duplicate"),
        [importRows]
    );

    const activePreviewRows = useMemo(() => {
        const base = previewTab === "new" ? newRows : duplicateRows;
        const q = previewSearch.trim().toLowerCase();
        if (!q) return base;
        return base.filter(
            (r) =>
                r.kode.toLowerCase().includes(q) ||
                String(r.nup).includes(q) ||
                r.nama.toLowerCase().includes(q) ||
                r.merk.toLowerCase().includes(q) ||
                r.lokasi.toLowerCase().includes(q)
        );
    }, [previewTab, newRows, duplicateRows, previewSearch]);

    const PREVIEW_PER_PAGE = 50;
    const previewTotalPages = Math.max(1, Math.ceil(activePreviewRows.length / PREVIEW_PER_PAGE));
    const paginatedPreviewRows = useMemo(() => {
        const safePage = Math.min(previewPage, previewTotalPages);
        const start = (safePage - 1) * PREVIEW_PER_PAGE;
        return activePreviewRows.slice(start, start + PREVIEW_PER_PAGE);
    }, [activePreviewRows, previewPage, previewTotalPages]);

    const moveImportRow = (rowNo: number, targetBucket: "new" | "duplicate") => {
        setImportRows((prev) =>
            prev.map((r) => {
                if (r.rowNo !== rowNo) return r;
                return {
                    ...r,
                    bucket: targetBucket,
                    reason:
                        targetBucket === "duplicate"
                            ? r.originDuplicate
                                ? r.reason || "Sudah ada di DB"
                                : "Dipindah manual"
                            : r.originDuplicate
                            ? "Dipindah dari duplikat (akan update DB)"
                            : undefined,
                };
            })
        );
    };

    const handlePickImportFile = async (file: File | null) => {
        if (!file) {
            resetImportModal();
            return;
        }
        setImportFile(file);
        setParsingPreview(true);
        setPreviewTab("new");
        setPreviewSearch("");
        setPreviewPage(1);
        try {
            const [buffer, existingRes] = await Promise.all([
                file.arrayBuffer(),
                api.get(`${SIMPEL_URL}/api/admin/barangs/existing-keys`),
            ]);

            const dbKeys = new Set<string>(
                Array.isArray(existingRes.data?.keys) ? existingRes.data.keys : []
            );

            const wb = XLSX.read(buffer, { type: "array" });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const rawObjects = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: "" });

            let invalidCount = 0;
            const seenInFile = new Set<string>();
            const parsedList: ImportPreviewRow[] = [];

            rawObjects.forEach((obj, index) => {
                const norm: Record<string, any> = {};
                Object.keys(obj).forEach((k) => {
                    norm[normalizeHeaderKey(k)] = obj[k];
                });

                const kode = String(norm.kode_barang ?? norm.kode ?? "").trim().slice(0, 15);
                const nama = String(norm.nama_barang ?? norm.nama ?? "").trim().slice(0, 255);
                const nupStr = String(norm.nup ?? "").trim();

                if (!kode || !nama || nupStr === "") {
                    invalidCount++;
                    return;
                }

                const nup = Math.max(0, Math.min(65535, Number(nupStr) || 0));
                const key = `${kode}|${nup}`;
                const existsInDb = dbKeys.has(key);
                const existsInFile = seenInFile.has(key);
                seenInFile.add(key);

                const isDup = existsInDb || existsInFile;
                const nilaiRaw = norm.nilai_perolehan ?? 0;
                const nilaiNum =
                    typeof nilaiRaw === "number"
                        ? Math.round(nilaiRaw)
                        : Number(String(nilaiRaw).replace(/[^0-9]/g, "") || 0);

                parsedList.push({
                    rowNo: index + 2,
                    kode,
                    nup,
                    nama,
                    merk: String(norm.merk ?? "").trim() || "-",
                    tipe: String(norm.tipe ?? "").trim() || "-",
                    kondisi: String(norm.kondisi ?? "").trim() || "Baik",
                    tanggal_perolehan: formatExcelDate(norm.tanggal_perolehan),
                    nilai_perolehan: nilaiNum,
                    lokasi: String(norm.lokasi_ruang ?? norm.lokasi ?? "").trim() || "-",
                    kode_register: String(norm.kode_register ?? "").trim(),
                    bucket: isDup ? "duplicate" : "new",
                    originDuplicate: isDup,
                    reason: existsInDb
                        ? "Sudah ada di DB"
                        : existsInFile
                        ? "Duplikat di Excel"
                        : undefined,
                });
            });

            setImportRows(parsedList);
            setImportMeta({
                totalRaw: rawObjects.length,
                invalidCount,
            });
        } catch (err: any) {
            console.error("Gagal membaca preview Excel:", err);
            notify(
                false,
                err?.response?.data?.message ||
                    "Gagal membaca isi file Excel atau mengecek duplikat."
            );
            resetImportModal();
        } finally {
            setParsingPreview(false);
        }
    };

    const handleImportExcel = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!importFile || importing || newRows.length === 0) return;
        setImporting(true);
        try {
            const CHUNK_SIZE = 500;
            let totalInserted = 0;
            let totalUpdated = 0;

            for (let i = 0; i < newRows.length; i += CHUNK_SIZE) {
                const chunk = newRows.slice(i, i + CHUNK_SIZE).map((r) => ({
                    kode: r.kode,
                    nup: r.nup,
                    nama: r.nama,
                    merk: r.merk,
                    tipe: r.tipe,
                    kondisi: r.kondisi,
                    tanggal_perolehan: r.tanggal_perolehan,
                    nilai_perolehan: r.nilai_perolehan,
                    lokasi: r.lokasi,
                    kode_register: r.kode_register,
                }));

                setImportProgress(
                    `Menyimpan ${Math.min(i + chunk.length, newRows.length).toLocaleString("id-ID")} / ${newRows.length.toLocaleString("id-ID")}...`
                );

                const res = await api.post(`${SIMPEL_URL}/api/admin/barangs/import-rows`, {
                    rows: chunk,
                });
                totalInserted += Number(res.data?.inserted || 0);
                totalUpdated += Number(res.data?.updated || 0);
            }

            const summaryMsg =
                `Import selesai: ${totalInserted} barang baru ditambahkan` +
                (totalUpdated > 0 ? `, ${totalUpdated} data diperbarui` : "") +
                (duplicateRows.length > 0 ? `, ${duplicateRows.length} duplikat dilewati.` : ".");

            notify(true, summaryMsg);
            setImportOpen(false);
            resetImportModal();
            setPage(1);
            fetchBarangs();
        } catch (err: any) {
            const errs = err?.response?.data?.errors;
            const firstErr = errs ? Object.values(errs)?.[0] : null;
            notify(
                false,
                (Array.isArray(firstErr) ? String(firstErr[0]) : null) ||
                    err?.response?.data?.message ||
                    "Gagal mengimpor data ke database."
            );
        } finally {
            setImporting(false);
            setImportProgress("");
        }
    };

    return (
        <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-lg font-extrabold text-slate-900 uppercase">Data Barang BMN</h2>
                    <p className="text-xs text-slate-500">
                        Master inventaris BMN termasuk gedung induk dan sub-ruangan TA 2026.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            resetImportModal();
                            setImportOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition cursor-pointer"
                    >
                        <FileSpreadsheet className="h-4 w-4" />
                        Import Excel
                    </button>
                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                    >
                        <Plus className="h-4 w-4" />
                        Tambah Data
                    </button>
                </div>
            </div>

            {flash && (
                <div
                    className={`rounded-xl px-4 py-3 text-xs font-semibold ${
                        flash.ok
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                    }`}
                >
                    {flash.text}
                </div>
            )}

            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
                {/* Toolbar mengikuti barang/index.blade.php */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        setPage(1);
                        setSearch(searchInput.trim());
                    }}
                    className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2"
                >
                    <select
                        value={typeFilter}
                        onChange={(e) => {
                            setTypeFilter(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                        <option value="all">Semua Jenis Aset</option>
                        <option value="building">Gedung Induk</option>
                        <option value="room">Ruangan Gedung</option>
                        <option value="other">Aset BMN Lainnya</option>
                    </select>

                    <select
                        value={searchBy}
                        onChange={(e) => setSearchBy(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                        <option value="nama">Nama</option>
                        <option value="kode">Kode</option>
                        <option value="merk">Merk</option>
                        <option value="lokasi">Lokasi</option>
                        <option value="nup">NUP</option>
                    </select>

                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder={`Cari berdasarkan ${searchBy}...`}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs text-slate-800 focus:bg-white focus:border-teal-500 focus:outline-none"
                        />
                    </div>

                    <button
                        type="submit"
                        className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                    >
                        Cari
                    </button>
                </form>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs min-w-[980px]">
                        <thead>
                            <tr className="bg-slate-100 text-slate-600 uppercase text-[11px] font-bold border-b-2 border-teal-400">
                                <th className="px-3 py-3 text-center">No</th>
                                <th className="px-3 py-3">Kode</th>
                                <th className="px-3 py-3">Nama</th>
                                <th className="px-3 py-3 text-center">NUP</th>
                                <th className="px-3 py-3">Kondisi</th>
                                <th className="px-3 py-3">Merk / Tipe</th>
                                <th className="px-3 py-3 whitespace-nowrap">Tgl Perolehan</th>
                                <th className="px-3 py-3 whitespace-nowrap text-right">Nilai Perolehan</th>
                                <th className="px-3 py-3">Lokasi</th>
                                <th className="px-3 py-3 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={10} className="px-4 py-10 text-center text-slate-400">
                                        Memuat data barang...
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="px-4 py-10 text-center text-slate-400 italic">
                                        Tidak ada data barang.
                                    </td>
                                </tr>
                            ) : (
                                items.map((item, idx) => (
                                    <tr key={item.id} className="odd:bg-slate-50/60 hover:bg-slate-100/80 transition">
                                        <td className="px-3 py-2.5 text-center text-slate-500">
                                            {(page - 1) * perPage + idx + 1}
                                        </td>
                                        <td className="px-3 py-2.5 font-mono text-slate-700">{item.kode}</td>
                                        <td className="px-3 py-2.5 font-semibold text-slate-900">
                                            <div>{item.nama}</div>
                                            {item.parent_id ? (
                                                <span className="inline-block mt-0.5 rounded-full bg-teal-50 border border-teal-200 px-2 py-0.2 text-[10px] font-bold text-teal-700">
                                                    Ruangan{item.nomor_ruangan ? ` • No. ${item.nomor_ruangan}` : ""}
                                                </span>
                                            ) : (item.ruangans_count || 0) > 0 ? (
                                                <span className="inline-block mt-0.5 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.2 text-[10px] font-bold text-blue-700">
                                                    Gedung Induk ({item.ruangans_count} ruangan)
                                                </span>
                                            ) : null}
                                        </td>
                                        <td className="px-3 py-2.5 text-center tabular-nums">{item.nup}</td>
                                        <td
                                            className={`px-3 py-2.5 font-semibold ${
                                                item.kondisi === "Proses Perbaikan"
                                                    ? "text-rose-600"
                                                    : "text-slate-700"
                                            }`}
                                        >
                                            {item.kondisi}
                                        </td>
                                        <td className="px-3 py-2.5 text-slate-600">
                                            <div>{item.merk || "-"}</div>
                                            <div className="text-[11px] text-slate-400">{item.tipe || "-"}</div>
                                        </td>
                                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                                            {item.tanggal_perolehan
                                                ? new Date(item.tanggal_perolehan).toLocaleDateString("id-ID", {
                                                      day: "numeric",
                                                      month: "short",
                                                      year: "numeric",
                                                  })
                                                : "-"}
                                        </td>
                                        <td className="px-3 py-2.5 whitespace-nowrap text-right tabular-nums text-slate-700">
                                            Rp. {Number(item.nilai_perolehan || 0).toLocaleString("id-ID")}
                                        </td>
                                        <td className="px-3 py-2.5 text-slate-600">{item.lokasi || "-"}</td>
                                        <td className="px-3 py-2.5">
                                            <div className="flex items-center justify-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setViewing(item)}
                                                    title="Lihat Detail"
                                                    className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50 cursor-pointer"
                                                >
                                                    <Eye className="h-4 w-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => openEdit(item)}
                                                    title="Edit"
                                                    className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                                                >
                                                    <Pencil className="h-4 w-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(item)}
                                                    title="Hapus"
                                                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <PaginationBar
                    currentPage={page}
                    totalItems={total}
                    perPage={perPage}
                    onPageChange={setPage}
                    onPerPageChange={(n) => {
                        setPerPage(n);
                        setPage(1);
                    }}
                    perPageOptions={[10, 25, 50, 100]}
                    itemLabel="barang"
                />
            </div>

            {/* Modal Tambah / Edit Barang */}
            {modalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={handleSave}
                        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h3 className="text-sm font-extrabold uppercase text-slate-900">
                                {editing ? "Ubah Data Barang" : "Tambah Data Barang"}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Kode Barang *</label>
                                <input
                                    type="text"
                                    required
                                    maxLength={15}
                                    value={form.kode}
                                    onChange={(e) => setForm((f) => ({ ...f, kode: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">NUP *</label>
                                <input
                                    type="number"
                                    required
                                    min={0}
                                    value={form.nup}
                                    onChange={(e) => setForm((f) => ({ ...f, nup: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block font-bold text-slate-700 mb-1">Nama Barang / Ruangan *</label>
                                <input
                                    type="text"
                                    required
                                    value={form.nama}
                                    onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Kondisi *</label>
                                <input
                                    type="text"
                                    required
                                    value={form.kondisi}
                                    onChange={(e) => setForm((f) => ({ ...f, kondisi: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Merk *</label>
                                <input
                                    type="text"
                                    required
                                    value={form.merk}
                                    onChange={(e) => setForm((f) => ({ ...f, merk: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Tipe *</label>
                                <input
                                    type="text"
                                    required
                                    value={form.tipe}
                                    onChange={(e) => setForm((f) => ({ ...f, tipe: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Tanggal Perolehan *</label>
                                <input
                                    type="date"
                                    required
                                    value={form.tanggal_perolehan}
                                    onChange={(e) => setForm((f) => ({ ...f, tanggal_perolehan: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Nilai Perolehan (Rp) *</label>
                                <input
                                    type="number"
                                    required
                                    min={0}
                                    value={form.nilai_perolehan}
                                    onChange={(e) => setForm((f) => ({ ...f, nilai_perolehan: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Lokasi / Lantai</label>
                                <input
                                    type="text"
                                    value={form.lokasi}
                                    onChange={(e) => setForm((f) => ({ ...f, lokasi: e.target.value }))}
                                    placeholder="mis. Lantai 1"
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Nomor Ruangan (Opsional)</label>
                                <input
                                    type="text"
                                    value={form.nomor_ruangan}
                                    onChange={(e) => setForm((f) => ({ ...f, nomor_ruangan: e.target.value }))}
                                    placeholder="mis. 64"
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Gedung Induk (Jika Ruangan)</label>
                                <select
                                    value={form.parent_id}
                                    onChange={(e) => setForm((f) => ({ ...f, parent_id: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                >
                                    <option value="">— Bukan sub-ruangan —</option>
                                    {parents.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.nama} (NUP {p.nup})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">Kode Register</label>
                                <input
                                    type="text"
                                    value={form.kode_register}
                                    onChange={(e) => setForm((f) => ({ ...f, kode_register: e.target.value }))}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>
                            <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                                <input
                                    id="is_selectable"
                                    type="checkbox"
                                    checked={form.is_selectable}
                                    onChange={(e) => setForm((f) => ({ ...f, is_selectable: e.target.checked }))}
                                    className="checkbox checkbox-xs checkbox-primary"
                                />
                                <label htmlFor="is_selectable" className="text-xs font-medium text-slate-700">
                                    Dapat dipilih pemohon saat membuat pengajuan pemeliharaan
                                </label>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                            >
                                {saving ? "Menyimpan..." : "Simpan"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal Import Excel Master Aset BMN (2 Tahap: Pilih & Preview → Simpan) */}
            {importOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={handleImportExcel}
                        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
                            <div className="flex items-center gap-2">
                                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                                <h3 className="text-sm font-extrabold uppercase text-slate-900">
                                    Import Excel Master Aset BMN
                                </h3>
                            </div>
                            <button
                                type="button"
                                disabled={importing}
                                onClick={() => setImportOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-900 space-y-1">
                                <p className="font-bold">Mendukung format ekspor Master Aset SIMAN (barang.xlsx):</p>
                                <p className="text-[11px] leading-relaxed">
                                    Kolom yang dibaca: <strong>Kode Barang</strong>, <strong>NUP</strong>,{" "}
                                    <strong>Nama Barang</strong>, <strong>Merk</strong>, <strong>Tipe</strong>,{" "}
                                    <strong>Kondisi</strong>, <strong>Tanggal Perolehan</strong>,{" "}
                                    <strong>Nilai Perolehan</strong>, <strong>Kode Register</strong>, dan{" "}
                                    <strong>Lokasi Ruang</strong>.
                                </p>
                                <p className="text-[11px] text-emerald-700">
                                    Data dengan Kode Barang + NUP yang sudah ada di database akan dilewati otomatis (hanya menambahkan data baru, tidak duplikat, dan tidak menimpa data eksisting maupun sub-ruangan gedung).
                                </p>
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1.5">
                                    1. Pilih File Excel (.xlsx / .xls / .csv) untuk Preview *
                                </label>
                                <input
                                    type="file"
                                    accept=".xlsx,.xls,.csv"
                                    required
                                    disabled={importing || parsingPreview}
                                    onChange={(e) => handlePickImportFile(e.target.files?.[0] || null)}
                                    className="file-input file-input-bordered file-input-sm w-full"
                                />
                                {importFile && (
                                    <p className="mt-1.5 text-[11px] text-slate-500">
                                        File dipilih: <strong>{importFile.name}</strong> (
                                        {(importFile.size / 1024).toFixed(1)} KB)
                                    </p>
                                )}
                            </div>

                            {parsingPreview && (
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-slate-500">
                                    Membaca isi file Excel &amp; mencocokkan duplikat dengan database...
                                </div>
                            )}

                            {!parsingPreview && importFile && (
                                <div className="space-y-3">
                                    {/* Ringkasan hasil baca Excel */}
                                    <div className="grid grid-cols-3 gap-2">
                                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                            <div className="text-[11px] text-slate-500">Total Baris Terbaca</div>
                                            <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                                                {importMeta.totalRaw.toLocaleString("id-ID")}
                                            </div>
                                            {importMeta.invalidCount > 0 && (
                                                <div className="text-[10px] text-rose-600 mt-0.5">
                                                    {importMeta.invalidCount} baris tidak lengkap
                                                </div>
                                            )}
                                        </div>
                                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                                            <div className="text-[11px] text-emerald-700">Data Baru (Siap Diimpor)</div>
                                            <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
                                                {newRows.length.toLocaleString("id-ID")}
                                            </div>
                                        </div>
                                        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                                            <div className="text-[11px] text-amber-700">Data Duplikat (Dilewati)</div>
                                            <div className="text-lg font-extrabold text-amber-700 tabular-nums">
                                                {duplicateRows.length.toLocaleString("id-ID")}
                                            </div>
                                        </div>
                                    </div>

                                    {/* 2 Tombol Tampilan (Data Baru vs Data Duplikat) + Cari */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 gap-1">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPreviewTab("new");
                                                    setPreviewPage(1);
                                                }}
                                                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                                                    previewTab === "new"
                                                        ? "bg-emerald-600 text-white shadow-2xs"
                                                        : "text-slate-600 hover:bg-white"
                                                }`}
                                            >
                                                Data Baru ({newRows.length.toLocaleString("id-ID")})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPreviewTab("duplicate");
                                                    setPreviewPage(1);
                                                }}
                                                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                                                    previewTab === "duplicate"
                                                        ? "bg-amber-600 text-white shadow-2xs"
                                                        : "text-slate-600 hover:bg-white"
                                                }`}
                                            >
                                                Data Duplikat ({duplicateRows.length.toLocaleString("id-ID")})
                                            </button>
                                        </div>

                                        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                                            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                value={previewSearch}
                                                onChange={(e) => {
                                                    setPreviewSearch(e.target.value);
                                                    setPreviewPage(1);
                                                }}
                                                placeholder="Cari kode, NUP, atau nama barang..."
                                                className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                                            />
                                        </div>
                                    </div>

                                    {/* Tabel Preview */}
                                    <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
                                        <table className="w-full text-left border-collapse text-[11px] min-w-[920px]">
                                            <thead className="sticky top-0 bg-slate-100 text-slate-600 uppercase font-bold border-b border-slate-200 z-10">
                                                <tr>
                                                    <th className="px-2.5 py-2 text-center">Baris</th>
                                                    <th className="px-2.5 py-2">Kode Barang</th>
                                                    <th className="px-2.5 py-2 text-center">NUP</th>
                                                    <th className="px-2.5 py-2">Nama Barang</th>
                                                    <th className="px-2.5 py-2">Merk / Tipe</th>
                                                    <th className="px-2.5 py-2">Kondisi</th>
                                                    <th className="px-2.5 py-2 text-right">Nilai Perolehan</th>
                                                    <th className="px-2.5 py-2">Keterangan</th>
                                                    <th className="px-2.5 py-2 text-center">Pindah</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {paginatedPreviewRows.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={9} className="px-4 py-8 text-center text-slate-400 italic">
                                                            {previewTab === "new"
                                                                ? "Tidak ada data baru pada filter ini."
                                                                : "Tidak ada data duplikat pada filter ini."}
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    paginatedPreviewRows.map((row) => (
                                                        <tr key={row.rowNo} className="odd:bg-slate-50/60 hover:bg-slate-100/70">
                                                            <td className="px-2.5 py-1.5 text-center font-mono text-slate-400">
                                                                {row.rowNo}
                                                            </td>
                                                            <td className="px-2.5 py-1.5 font-mono">{row.kode}</td>
                                                            <td className="px-2.5 py-1.5 text-center">{row.nup}</td>
                                                            <td className="px-2.5 py-1.5 font-semibold text-slate-900">
                                                                {row.nama}
                                                            </td>
                                                            <td className="px-2.5 py-1.5">
                                                                {row.merk} / {row.tipe}
                                                            </td>
                                                            <td className="px-2.5 py-1.5">{row.kondisi}</td>
                                                            <td className="px-2.5 py-1.5 text-right tabular-nums whitespace-nowrap">
                                                                Rp. {row.nilai_perolehan.toLocaleString("id-ID")}
                                                            </td>
                                                            <td className="px-2.5 py-1.5">
                                                                {row.reason ? (
                                                                    <span
                                                                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                                            row.bucket === "new"
                                                                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                                                                : "bg-amber-50 text-amber-700 border border-amber-200"
                                                                        }`}
                                                                    >
                                                                        {row.reason}
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-block rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold">
                                                                        Baru
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="px-2.5 py-1.5 text-center whitespace-nowrap">
                                                                {previewTab === "new" ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => moveImportRow(row.rowNo, "duplicate")}
                                                                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                                                                        title="Pindahkan ke daftar duplikat (tidak diimpor)"
                                                                    >
                                                                        <ArrowLeftRight className="h-3 w-3" />
                                                                        Ke Duplikat
                                                                    </button>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => moveImportRow(row.rowNo, "new")}
                                                                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                                                                        title="Pindahkan ke Data Baru agar ikut disimpan"
                                                                    >
                                                                        <ArrowLeftRight className="h-3 w-3" />
                                                                        Ke Data Baru
                                                                    </button>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Mini pagination dalam preview */}
                                    {activePreviewRows.length > PREVIEW_PER_PAGE && (
                                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                                            <span>
                                                Halaman {Math.min(previewPage, previewTotalPages)} dari {previewTotalPages} (
                                                {activePreviewRows.length.toLocaleString("id-ID")} baris)
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    disabled={previewPage <= 1}
                                                    onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                                                    className="rounded-lg border border-slate-200 px-2.5 py-1 font-bold hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                                                >
                                                    ← Prev
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={previewPage >= previewTotalPages}
                                                    onClick={() =>
                                                        setPreviewPage((p) => Math.min(previewTotalPages, p + 1))
                                                    }
                                                    className="rounded-lg border border-slate-200 px-2.5 py-1 font-bold hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                                                >
                                                    Next →
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 shrink-0">
                            <span className="text-[11px] text-slate-500">
                                {importing && importProgress
                                    ? importProgress
                                    : importFile && !parsingPreview
                                    ? `Hanya ${newRows.length.toLocaleString("id-ID")} data di tab "Data Baru" yang akan disimpan (${duplicateRows.length.toLocaleString("id-ID")} duplikat dilewati).`
                                    : "Pilih file Excel terlebih dahulu untuk melihat preview."}
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={importing}
                                    onClick={() => setImportOpen(false)}
                                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={importing || parsingPreview || !importFile || newRows.length === 0}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                >
                                    <Upload className="h-3.5 w-3.5" />
                                    {importing
                                        ? importProgress || "Menyimpan..."
                                        : newRows.length > 0
                                        ? `Simpan & Import (${newRows.length.toLocaleString("id-ID")})`
                                        : "Simpan & Import"}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal Detail Barang */}
            {viewing && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-3 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h3 className="text-sm font-extrabold text-slate-900">Detail Barang BMN</h3>
                            <button
                                type="button"
                                onClick={() => setViewing(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <dl className="grid grid-cols-2 gap-y-2 gap-x-4">
                            <div>
                                <dt className="text-slate-400">Kode Barang</dt>
                                <dd className="font-mono font-bold text-slate-800">{viewing.kode}</dd>
                            </div>
                            <div>
                                <dt className="text-slate-400">NUP</dt>
                                <dd className="font-bold text-slate-800">{viewing.nup}</dd>
                            </div>
                            <div className="col-span-2">
                                <dt className="text-slate-400">Nama</dt>
                                <dd className="font-bold text-slate-900">{viewing.nama}</dd>
                            </div>
                            <div>
                                <dt className="text-slate-400">Kondisi</dt>
                                <dd className="font-semibold text-slate-800">{viewing.kondisi}</dd>
                            </div>
                            <div>
                                <dt className="text-slate-400">Merk / Tipe</dt>
                                <dd className="text-slate-800">
                                    {viewing.merk} / {viewing.tipe}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-slate-400">Lokasi</dt>
                                <dd className="text-slate-800">
                                    {viewing.lokasi || "-"}
                                    {viewing.nomor_ruangan ? ` (No. ${viewing.nomor_ruangan})` : ""}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-slate-400">Nilai Perolehan</dt>
                                <dd className="font-semibold text-slate-800">
                                    Rp. {Number(viewing.nilai_perolehan || 0).toLocaleString("id-ID")}
                                </dd>
                            </div>
                            {viewing.parent && (
                                <div className="col-span-2">
                                    <dt className="text-slate-400">Gedung Induk</dt>
                                    <dd className="font-semibold text-[#005baa]">
                                        {viewing.parent.nama} (NUP {viewing.parent.nup})
                                    </dd>
                                </div>
                            )}
                        </dl>
                    </div>
                </div>
            )}
        </div>
    );
}
