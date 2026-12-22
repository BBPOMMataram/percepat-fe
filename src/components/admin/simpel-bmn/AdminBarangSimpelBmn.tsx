"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import api from "@/utils/api";
import PaginationBar from "@/components/common/PaginationBar";
import { ArrowLeftRight, Building2, FileSpreadsheet, Search, Upload, X } from "lucide-react";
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

const COLUMN_ALIASES: Record<string, string[]> = {
    kode: ["kode_barang", "kode_bmn", "kode_aset", "kd_brg", "kode"],
    nup: ["nup", "no_urut_pendaftaran", "nomor_urut"],
    nama: ["nama_barang", "uraian_barang", "nama_aset", "uraian", "nama"],
    merk: ["merk", "merek", "merk_tipe"],
    tipe: ["tipe", "type", "model"],
    kondisi: ["kondisi", "kondisi_barang", "keadaan"],
    tanggal_perolehan: [
        "tanggal_perolehan",
        "tgl_perolehan",
        "tanggal_buku_pertama",
        "tgl_buku_pertama",
    ],
    nilai_perolehan: [
        "nilai_perolehan",
        "nilai_perolehan_pertama",
        "harga_perolehan",
        "nilai_buku",
        "nilai",
    ],
    kode_register: ["kode_register", "no_register", "register"],
    lokasi: ["lokasi_ruang", "nama_ruangan", "ruangan", "lokasi"],
};

function resolveColumnMap(headers: string[]): Record<string, number> {
    const normalized = headers.map((h) => normalizeHeaderKey(h));
    const map: Record<string, number> = {};
    for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
        for (const alias of aliases) {
            const idx = normalized.indexOf(alias);
            if (idx !== -1) {
                map[field] = idx;
                break;
            }
        }
    }
    return map;
}

function getCellValue(ws: XLSX.WorkSheet, r: number, c: number | undefined): any {
    if (c === undefined || c < 0) return "";
    const cell = ws[XLSX.utils.encode_cell({ r, c })];
    return cell ? cell.v : "";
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
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [total, setTotal] = useState(0);

    const [searchBy, setSearchBy] = useState("nama");
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");

    const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

    // Modal Tambah Ruangan Gedung
    const [roomOpen, setRoomOpen] = useState(false);
    const [parents, setParents] = useState<
        { id: number; kode: string; nama: string; nup: number; merk?: string | null; ruangans_count?: number }[]
    >([]);
    const [loadingParents, setLoadingParents] = useState(false);
    const [roomForm, setRoomForm] = useState({
        parent_id: "",
        nama_ruangan: "",
        nomor_ruangan: "",
        lokasi: "Lantai 1",
    });
    const [savingRoom, setSavingRoom] = useState(false);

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

    const openAddRoom = async () => {
        setRoomForm({ parent_id: "", nama_ruangan: "", nomor_ruangan: "", lokasi: "Lantai 1" });
        setRoomOpen(true);
        if (parents.length === 0) {
            setLoadingParents(true);
            try {
                const res = await api.get(`${SIMPEL_URL}/api/admin/barangs/parents`);
                setParents(Array.isArray(res.data?.data) ? res.data.data : []);
            } catch {
                notify(false, "Gagal memuat daftar gedung induk.");
            } finally {
                setLoadingParents(false);
            }
        }
    };

    const handleSaveRoom = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!roomForm.parent_id || !roomForm.nama_ruangan.trim() || savingRoom) return;
        setSavingRoom(true);
        try {
            const res = await api.post(`${SIMPEL_URL}/api/admin/barangs/rooms`, {
                parent_id: Number(roomForm.parent_id),
                nama_ruangan: roomForm.nama_ruangan.trim(),
                nomor_ruangan: roomForm.nomor_ruangan.trim() || null,
                lokasi: roomForm.lokasi.trim() || null,
            });
            notify(true, res.data?.message || "Ruangan berhasil ditambahkan!");
            setRoomOpen(false);
            setParents([]); // refresh ruangans_count next time
            fetchBarangs();
        } catch (err: any) {
            const errs = err?.response?.data?.errors;
            const firstErr = errs ? Object.values(errs)?.[0] : null;
            notify(
                false,
                (Array.isArray(firstErr) ? String(firstErr[0]) : null) ||
                    err?.response?.data?.message ||
                    "Gagal menambahkan ruangan."
            );
        } finally {
            setSavingRoom(false);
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

            const wb = XLSX.read(buffer, {
                type: "array",
                cellStyles: false,
                cellHTML: false,
                cellFormula: false,
            });
            const ws = wb.Sheets[wb.SheetNames[0]];
            if (!ws || !ws["!ref"]) {
                throw new Error("Sheet Excel kosong.");
            }

            // Cari batas baris & kolom sebenarnya dari sel yang terisi (cegah lag jika !ref sampai 300.000 baris kosong)
            const refRange = XLSX.utils.decode_range(ws["!ref"]);
            let maxRow = 0;
            let maxCol = Math.min(refRange.e.c, 150);
            for (const key of Object.keys(ws)) {
                if (key.startsWith("!")) continue;
                const cell = ws[key];
                if (!cell || cell.v === "" || cell.v === null || cell.v === undefined) continue;
                const addr = XLSX.utils.decode_cell(key);
                if (addr.r > maxRow) maxRow = addr.r;
                if (addr.c > maxCol && addr.c <= 150) maxCol = addr.c;
            }

            // Auto-deteksi baris header (scan 15 baris pertama) agar tahan jika ada judul di atas tabel
            let headerRowIdx = 0;
            let colMap: Record<string, number> = {};
            const scanLimit = Math.min(15, maxRow);
            for (let r = 0; r <= scanLimit; r++) {
                const rowHeaders: string[] = [];
                for (let c = 0; c <= maxCol; c++) {
                    rowHeaders.push(String(getCellValue(ws, r, c) ?? "").trim());
                }
                const candidate = resolveColumnMap(rowHeaders);
                if (
                    candidate.kode !== undefined &&
                    (candidate.nama !== undefined || candidate.nup !== undefined)
                ) {
                    headerRowIdx = r;
                    colMap = candidate;
                    break;
                }
            }

            if (colMap.kode === undefined || colMap.nama === undefined) {
                throw new Error(
                    "Kolom wajib (Kode Barang & Nama Barang) tidak ditemukan pada file Excel ini."
                );
            }

            let totalNonEmptyRows = 0;
            let invalidCount = 0;
            const seenInFile = new Set<string>();
            const parsedList: ImportPreviewRow[] = [];

            for (let r = headerRowIdx + 1; r <= maxRow; r++) {
                const rawKode = getCellValue(ws, r, colMap.kode);
                const rawNama = getCellValue(ws, r, colMap.nama);
                const rawNup = getCellValue(ws, r, colMap.nup);

                const kode = String(rawKode ?? "").trim().slice(0, 15);
                const nama = String(rawNama ?? "").trim().slice(0, 255);
                const nupStr = String(rawNup ?? "").trim();

                // Lewati baris yang benar-benar kosong (seperti baris pemisah atau baris kosong di bawah)
                if (!kode && !nama && !nupStr) {
                    continue;
                }

                totalNonEmptyRows++;

                if (!kode || !nama || nupStr === "") {
                    invalidCount++;
                    continue;
                }

                const nup = Math.max(0, Math.min(65535, Number(nupStr) || 0));
                const key = `${kode}|${nup}`;
                const existsInDb = dbKeys.has(key);
                const existsInFile = seenInFile.has(key);
                seenInFile.add(key);

                const isDup = existsInDb || existsInFile;
                const nilaiRaw = getCellValue(ws, r, colMap.nilai_perolehan);
                const nilaiNum =
                    typeof nilaiRaw === "number"
                        ? Math.round(nilaiRaw)
                        : Number(String(nilaiRaw ?? "").replace(/[^0-9]/g, "") || 0);

                parsedList.push({
                    rowNo: r + 1,
                    kode,
                    nup,
                    nama,
                    merk: String(getCellValue(ws, r, colMap.merk) ?? "").trim() || "-",
                    tipe: String(getCellValue(ws, r, colMap.tipe) ?? "").trim() || "-",
                    kondisi: String(getCellValue(ws, r, colMap.kondisi) ?? "").trim() || "Baik",
                    tanggal_perolehan: formatExcelDate(
                        getCellValue(ws, r, colMap.tanggal_perolehan)
                    ),
                    nilai_perolehan: nilaiNum,
                    lokasi: String(getCellValue(ws, r, colMap.lokasi) ?? "").trim() || "-",
                    kode_register: String(getCellValue(ws, r, colMap.kode_register) ?? "").trim(),
                    bucket: isDup ? "duplicate" : "new",
                    originDuplicate: isDup,
                    reason: existsInDb
                        ? "Sudah ada di DB"
                        : existsInFile
                        ? "Duplikat di Excel"
                        : undefined,
                });
            }

            setImportRows(parsedList);
            setImportMeta({
                totalRaw: totalNonEmptyRows,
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
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={openAddRoom}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                    >
                        <Building2 className="h-4 w-4" />
                        + Tambah Ruangan
                    </button>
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
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                                        Memuat data barang...
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="px-4 py-10 text-center text-slate-400 italic">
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

            {/* Modal Tambah Ruangan Gedung */}
            {roomOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={handleSaveRoom}
                        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                                <Building2 className="h-4 w-4 text-teal-600" />
                                <h3 className="text-sm font-extrabold uppercase text-slate-900">
                                    Tambah Ruangan Gedung
                                </h3>
                            </div>
                            <button
                                type="button"
                                disabled={savingRoom}
                                onClick={() => setRoomOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-teal-900 text-[11px] leading-relaxed">
                            Kode Barang, NUP, Tanggal Perolehan, dan Kode Register akan mengikuti gedung induk secara otomatis (Nilai Perolehan diisi Rp 0 agar tidak terhitung ganda).
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="block font-bold text-slate-700 mb-1">
                                    Pilih Gedung Induk *
                                </label>
                                <select
                                    required
                                    disabled={loadingParents || savingRoom}
                                    value={roomForm.parent_id}
                                    onChange={(e) =>
                                        setRoomForm((f) => ({ ...f, parent_id: e.target.value }))
                                    }
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                                >
                                    <option value="">
                                        {loadingParents ? "Memuat daftar gedung..." : "-- Pilih Gedung Induk --"}
                                    </option>
                                    {parents.map((p) => {
                                        const merkLabel =
                                            p.merk && p.merk !== "-" ? ` (${p.merk})` : "";
                                        const countLabel =
                                            typeof p.ruangans_count === "number"
                                                ? ` • ${p.ruangans_count} ruangan`
                                                : "";
                                        return (
                                            <option key={p.id} value={p.id}>
                                                {p.nama}
                                                {merkLabel} — NUP {p.nup}
                                                {countLabel}
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>

                            <div>
                                <label className="block font-bold text-slate-700 mb-1">
                                    Nama Ruangan *
                                </label>
                                <input
                                    type="text"
                                    required
                                    maxLength={180}
                                    disabled={savingRoom}
                                    value={roomForm.nama_ruangan}
                                    onChange={(e) =>
                                        setRoomForm((f) => ({ ...f, nama_ruangan: e.target.value }))
                                    }
                                    placeholder="mis. Ruang Server Baru"
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">
                                        Nomor Ruangan (Opsional)
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={30}
                                        disabled={savingRoom}
                                        value={roomForm.nomor_ruangan}
                                        onChange={(e) =>
                                            setRoomForm((f) => ({ ...f, nomor_ruangan: e.target.value }))
                                        }
                                        placeholder="mis. 95"
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">
                                        Lokasi / Lantai
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={100}
                                        disabled={savingRoom}
                                        value={roomForm.lokasi}
                                        onChange={(e) =>
                                            setRoomForm((f) => ({ ...f, lokasi: e.target.value }))
                                        }
                                        placeholder="mis. Lantai 1"
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                            <button
                                type="button"
                                disabled={savingRoom}
                                onClick={() => setRoomOpen(false)}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={savingRoom || !roomForm.parent_id || !roomForm.nama_ruangan.trim()}
                                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
                            >
                                {savingRoom ? "Menyimpan..." : "Simpan Ruangan"}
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
        </div>
    );
}
