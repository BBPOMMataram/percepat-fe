import { showAlert } from "@/features/alertSlice"
import api from "@/utils/api"
import { useEffect, useMemo, useState } from "react"
import { useDispatch } from "react-redux"
import * as XLSX from "xlsx"

interface PreviewKehadiranRow {
    nip: string
    nama: string
    jenisPegawai: string
    tanggal: string
    jamMasuk: string
    jamPulang: string
    jamTotal: string
    terlambat: string
    lembur: string
    checkIn: string
    checkOut: string
    tipeAbsen: string
}

function normalizeHeader(val: unknown): string {
    if (val === null || val === undefined) return ""
    return String(val)
        .toLowerCase()
        .replace(/[_\-/. \n\r\t]+/g, " ")
        .trim()
}

function parseExcelDatePreview(val: unknown): string | null {
    if (val === null || val === undefined) return null
    if (typeof val === "number" && val > 20000 && val < 100000) {
        const utc = new Date(Math.round((val - 25569) * 86400 * 1000))
        if (!Number.isNaN(utc.getTime())) {
            const y = utc.getUTCFullYear()
            const m = String(utc.getUTCMonth() + 1).padStart(2, "0")
            const d = String(utc.getUTCDate()).padStart(2, "0")
            return `${y}-${m}-${d}`
        }
    }
    const str = String(val).trim()
    if (!str || str === "-" || str.toLowerCase() === "tanggal") return null
    const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
    if (isoMatch) {
        return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`
    }
    const dmyMatch = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/)
    if (dmyMatch) {
        return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`
    }
    return str
}

function parseExcelTimePreview(val: unknown): string {
    if (val === null || val === undefined) return "-"
    if (typeof val === "number" && val >= 0) {
        const frac = val >= 1 ? val - Math.floor(val) : val
        const totalSec = Math.min(86399, Math.round(frac * 86400))
        const h = String(Math.floor(totalSec / 3600)).padStart(2, "0")
        const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0")
        const s = String(totalSec % 60).padStart(2, "0")
        return `${h}:${m}:${s}`
    }
    const str = String(val).trim()
    if (!str || str === "-") return "-"
    return str
}

function cleanNipPreview(val: unknown): string | null {
    if (val === null || val === undefined) return null
    const str = typeof val === "number"
        ? val.toLocaleString("fullwide", { useGrouping: false })
        : String(val).trim().replace(/^['`]+/, "").trim()
    if (!str || str === "-" || str.toLowerCase() === "nip") return null
    return str
}

function detectHeaderMap(row: unknown[]): Record<string, number> | null {
    const aliases: Record<string, string[]> = {
        nip: ["nip", "nip nik", "nik", "nip pegawai", "no induk", "nomor induk"],
        nama: ["nama", "nama pegawai", "pegawai"],
        jenis_pegawai: ["jenis pegawai", "status pegawai", "jenis"],
        tanggal: ["tanggal", "tgl", "tanggal absensi", "tanggal kehadiran"],
        jam_kerja_masuk: ["jam kerja masuk", "jam masuk", "jadwal masuk"],
        jam_kerja_pulang: ["jam kerja pulang", "jam pulang", "jadwal pulang"],
        jam_total: ["jam total", "total jam", "total jam kerja", "jam kerja total"],
        total_terlambat: ["total terlambat", "terlambat", "lama terlambat"],
        total_lembur: ["total lembur", "lembur", "lama lembur"],
        check_in: ["check in", "checkin", "absen masuk", "waktu masuk"],
        check_out: ["check out", "checkout", "absen pulang", "waktu pulang"],
        tipe_absen: ["tipe absen", "status absen", "keterangan", "status kehadiran"],
    }
    const map: Record<string, number> = {}
    row.forEach((cell, idx) => {
        const norm = normalizeHeader(cell)
        if (!norm) return
        for (const [field, candidates] of Object.entries(aliases)) {
            if (map[field] !== undefined) continue
            if (candidates.includes(norm)) {
                map[field] = idx
                break
            }
        }
    })
    return map.nip !== undefined && map.tanggal !== undefined ? map : null
}

export default function AdminPresensiBestEmployee() {
    const [data, setData] = useState<any>([])
    const [month, setMonth] = useState<number>(new Date().getMonth() + 1)
    const [year, setYear] = useState<number>(new Date().getFullYear())
    const [search, setSearch] = useState<string>("")
    const [fullData, setFullData] = useState<any[] | null>(null)
    const [loadingAll, setLoadingAll] = useState<boolean>(false)
    const [uploading, setUploading] = useState<boolean>(false)
    const [file, setFile] = useState<File | null>(null)
    const [previewOpen, setPreviewOpen] = useState<boolean>(false)
    const [parsingPreview, setParsingPreview] = useState<boolean>(false)
    const [previewRows, setPreviewRows] = useState<PreviewKehadiranRow[]>([])
    const [existingKeysSet, setExistingKeysSet] = useState<Set<string>>(new Set())
    const [previewTab, setPreviewTab] = useState<"new" | "duplicate">("new")
    const [overwriteExisting, setOverwriteExisting] = useState<boolean>(false)
    const [previewSkipped, setPreviewSkipped] = useState<number>(0)
    const [previewSearch, setPreviewSearch] = useState<string>("")
    const [previewError, setPreviewError] = useState<string | null>(null)
    const [itemsPerPage, setItemsPerPage] = useState<number>(10)
    const [sortColumn, setSortColumn] = useState<'work' | 'late'>('work')
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
    const dispatch = useDispatch()

    const handleSelectFileForPreview = async (selectedFile: File | null) => {
        setFile(selectedFile)
        setPreviewRows([])
        setPreviewSkipped(0)
        setPreviewSearch("")
        setPreviewError(null)
        if (!selectedFile) {
            setPreviewOpen(false)
            return
        }

        setParsingPreview(true)
        setPreviewOpen(true)
        try {
            const buf = await selectedFile.arrayBuffer()
            const wb = XLSX.read(buf, { type: "array", raw: true })
            const firstSheet = wb.SheetNames[0]
            if (!firstSheet) {
                setPreviewError("File Excel tidak memiliki sheet.")
                return
            }
            const ws = wb.Sheets[firstSheet]
            const rawRows: unknown[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true })
            if (!rawRows || rawRows.length < 2) {
                setPreviewError("File tidak memiliki data yang dapat dibaca.")
                return
            }

            let headerRowIdx: number | null = null
            let colMap: Record<string, number> | null = null
            const scanLimit = Math.min(10, rawRows.length)
            for (let i = 0; i < scanLimit; i++) {
                const detected = detectHeaderMap(rawRows[i] || [])
                if (detected) {
                    headerRowIdx = i
                    colMap = detected
                    break
                }
            }

            const startIdx = headerRowIdx !== null ? headerRowIdx + 1 : 1
            if (!colMap) {
                colMap = {
                    nip: 1,
                    nama: 2,
                    jenis_pegawai: 3,
                    tanggal: 4,
                    jam_kerja_masuk: 5,
                    jam_kerja_pulang: 6,
                    jam_total: 7,
                    total_terlambat: 8,
                    total_lembur: 10,
                    check_in: 11,
                    check_out: 12,
                    tipe_absen: 13,
                }
            }

            const dedupMap = new Map<string, PreviewKehadiranRow>()
            let skipped = 0
            const cell = (r: unknown[], key: string) =>
                colMap![key] !== undefined ? r[colMap![key]] : undefined

            for (let i = startIdx; i < rawRows.length; i++) {
                const r = rawRows[i] || []
                const nip = cleanNipPreview(cell(r, "nip"))
                const tanggal = parseExcelDatePreview(cell(r, "tanggal"))
                if (!nip || !tanggal) {
                    skipped++
                    continue
                }
                const key = `${nip}|${tanggal}`
                if (dedupMap.has(key)) skipped++
                dedupMap.set(key, {
                    nip,
                    nama: String(cell(r, "nama") ?? "-").trim() || "-",
                    jenisPegawai: String(cell(r, "jenis_pegawai") ?? "-").trim() || "-",
                    tanggal,
                    jamMasuk: parseExcelTimePreview(cell(r, "jam_kerja_masuk")),
                    jamPulang: parseExcelTimePreview(cell(r, "jam_kerja_pulang")),
                    jamTotal: parseExcelTimePreview(cell(r, "jam_total")),
                    terlambat: parseExcelTimePreview(cell(r, "total_terlambat")),
                    lembur: parseExcelTimePreview(cell(r, "total_lembur")),
                    checkIn: parseExcelTimePreview(cell(r, "check_in")),
                    checkOut: parseExcelTimePreview(cell(r, "check_out")),
                    tipeAbsen: String(cell(r, "tipe_absen") ?? "-").trim() || "-",
                })
            }

            const parsed = Array.from(dedupMap.values())
            setPreviewRows(parsed)
            setPreviewSkipped(skipped)
            setOverwriteExisting(false)
            if (parsed.length === 0) {
                setExistingKeysSet(new Set())
                setPreviewError("Tidak ditemukan baris valid dengan kolom NIP dan Tanggal.")
                return
            }

            // Cek data yang sudah ada di database berdasarkan rentang tanggal file
            let minDate = ""
            let maxDate = ""
            for (const row of parsed) {
                if (!minDate || row.tanggal < minDate) minDate = row.tanggal
                if (!maxDate || row.tanggal > maxDate) maxDate = row.tanggal
            }

            try {
                const keyRes = await api.get(
                    `${process.env.NEXT_PUBLIC_BACKEND_URL_BEST_EMPLOYEE}/api/kehadiran/existing-keys`,
                    { params: { from: minDate, to: maxDate } }
                )
                const keys: string[] = Array.isArray(keyRes.data?.keys) ? keyRes.data.keys : []
                const set = new Set(keys)
                setExistingKeysSet(set)
                const newCount = parsed.filter((r) => !set.has(`${r.nip}|${r.tanggal}`)).length
                setPreviewTab(newCount > 0 ? "new" : "duplicate")
            } catch (keyErr) {
                console.warn("Gagal mengecek duplikat dari database:", keyErr)
                setExistingKeysSet(new Set())
                setPreviewTab("new")
            }
        } catch (err: any) {
            console.error("Gagal membaca preview excel:", err)
            setPreviewError(err?.message || "Gagal membaca isi file Excel.")
        } finally {
            setParsingPreview(false)
        }
    }

    const previewStats = useMemo(() => {
        const uniqueNips = new Set<string>()
        let minDate = ""
        let maxDate = ""
        for (const row of previewRows) {
            uniqueNips.add(row.nip)
            if (!minDate || row.tanggal < minDate) minDate = row.tanggal
            if (!maxDate || row.tanggal > maxDate) maxDate = row.tanggal
        }
        return {
            uniqueEmployees: uniqueNips.size,
            dateRange: minDate && maxDate ? (minDate === maxDate ? minDate : `${minDate} s/d ${maxDate}`) : "-",
        }
    }, [previewRows])

    const { newPreviewRows, duplicatePreviewRows } = useMemo(() => {
        const nextNew: PreviewKehadiranRow[] = []
        const nextDup: PreviewKehadiranRow[] = []
        for (const r of previewRows) {
            if (existingKeysSet.has(`${r.nip}|${r.tanggal}`)) {
                nextDup.push(r)
            } else {
                nextNew.push(r)
            }
        }
        return { newPreviewRows: nextNew, duplicatePreviewRows: nextDup }
    }, [previewRows, existingKeysSet])

    const activePreviewSource = previewTab === "new" ? newPreviewRows : duplicatePreviewRows

    const filteredPreviewRows = useMemo(() => {
        const q = previewSearch.trim().toLowerCase()
        if (!q) return activePreviewSource
        return activePreviewSource.filter(
            (r) =>
                r.nip.toLowerCase().includes(q) ||
                r.nama.toLowerCase().includes(q) ||
                r.tanggal.toLowerCase().includes(q) ||
                r.tipeAbsen.toLowerCase().includes(q)
        )
    }, [activePreviewSource, previewSearch])

    const handleConfirmUpload = async () => {
        if (!file || uploading) return
        try {
            setUploading(true)
            const form = new FormData()
            form.append('file', file)
            if (overwriteExisting) {
                form.append('overwrite_existing', '1')
            }
            const url = `${process.env.NEXT_PUBLIC_BACKEND_URL_BEST_EMPLOYEE}/api/kehadiran/upload`
            const uploadRes = await api.post(url, form, {
                headers: { 'Content-Type': 'multipart/form-data' },
            })
            // reload data setelah upload
            const res = await api.get(`${process.env.NEXT_PUBLIC_BACKEND_URL_BEST_EMPLOYEE}/api/kehadiran?m=${month}&y=${year}&per_page=${itemsPerPage}`)
            setData(res.data)
            setFullData(null)
            setFile(null)
            setPreviewOpen(false)
            setPreviewRows([])
            const inputEl = document.getElementById('be-import-file') as HTMLInputElement | null
            if (inputEl) inputEl.value = ''
            dispatch(showAlert({
                type: 'success',
                message: 'Berhasil mengunggah file presensi',
                description: uploadRes?.data?.message || 'Data presensi telah diperbarui.',
            }))
        } catch (err: any) {
            console.error('Upload gagal', err)
            const fieldErrors = err?.response?.data?.errors
            const firstFieldError = fieldErrors
                ? Object.values(fieldErrors).flat()[0]
                : null
            const description =
                (typeof firstFieldError === 'string' && firstFieldError) ||
                err?.response?.data?.message ||
                err?.message ||
                'Terjadi kesalahan saat mengunggah file.'
            dispatch(showAlert({ type: 'error', message: 'Upload gagal', description }))
        } finally {
            setUploading(false)
        }
    }

    const formatSecondsHMS = (value: unknown) => {
        if (value === null || value === undefined || value === '') return '-'
        const total = Number(value)
        if (!Number.isFinite(total)) return '-'
        const secs = Math.max(0, Math.floor(total))
        const hrs = Math.floor(secs / 3600)
        const mins = Math.floor((secs % 3600) / 60)
        const s = secs % 60
        const pad = (n: number) => String(n).padStart(2, '0')
        return `${pad(hrs)}:${pad(mins)}:${pad(s)}`
    }

    useEffect(() => {
        // reset cache of full data when month/year changes
        setFullData(null)
        setLoadingAll(false)
        api.get(`${process.env.NEXT_PUBLIC_BACKEND_URL_BEST_EMPLOYEE}/api/kehadiran?m=${month}&y=${year}&per_page=${itemsPerPage}`)
            .then(res => {
                setData(res.data)
            })
    }, [month, year, itemsPerPage])

    // Load all pages when searching so results include all data, not just current page
    useEffect(() => {
        const loadAll = async () => {
            try {
                setLoadingAll(true)
                const base = `${process.env.NEXT_PUBLIC_BACKEND_URL_BEST_EMPLOYEE}/api/kehadiran?m=${month}&y=${year}`
                // If first page not in cache, fetch it to know pagination
                const firstRes = await api.get(base)
                const firstData = firstRes.data
                const lastPage = firstData?.meta?.last_page || 1
                let items: any[] = Array.isArray(firstData?.data) ? [...firstData.data] : []
                for (let p = 2; p <= lastPage; p++) {
                    const res = await api.get(`${base}&page=${p}`)
                    if (Array.isArray(res.data?.data)) items = items.concat(res.data.data)
                }
                setFullData(items)
            } catch (e) {
                console.error('Load all pages failed', e)
                setFullData([])
            } finally {
                setLoadingAll(false)
            }
        }
        if (search.trim() && fullData === null && !loadingAll) {
            loadAll()
        }
    }, [search, month, year, fullData, loadingAll, itemsPerPage])

    return (
        <>
            <div className="bg-white rounded-2xl shadow px-8 py-4 mb-2 flex flex-col md:flex-row">
                <div className="text-lg font-semibold text-gray-800 uppercase">Data Presensi</div>
                <h2 className="text-xl font-semibold text-gray-800 uppercase md:ml-auto">Admin Panel Best Employee</h2>
            </div>
            <div className="bg-white rounded-2xl shadow px-8 py-4">
                <div className="flex flex-col mb-4 gap-8">
                    <div className="flex flex-wrap gap-4">
                        <div className="flex items-center gap-2">
                            <label className="text-sm text-gray-700">Bulan</label>
                            <select
                                className="select select-bordered select-xs"
                                value={month}
                                onChange={(e) => setMonth(Number(e.target.value))}
                            >
                                <option value={1}>Januari</option>
                                <option value={2}>Februari</option>
                                <option value={3}>Maret</option>
                                <option value={4}>April</option>
                                <option value={5}>Mei</option>
                                <option value={6}>Juni</option>
                                <option value={7}>Juli</option>
                                <option value={8}>Agustus</option>
                                <option value={9}>September</option>
                                <option value={10}>Oktober</option>
                                <option value={11}>November</option>
                                <option value={12}>Desember</option>
                            </select>
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-sm text-gray-700">Tahun</label>
                            <select
                                className="select select-bordered select-xs"
                                value={year}
                                onChange={(e) => setYear(Number(e.target.value))}
                            >
                                {Array.from({ length: 4 }).map((_, i) => {
                                    const y = 2025 + i
                                    return (
                                        <option key={y} value={y}>{y}</option>
                                    )
                                })}
                            </select>
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-sm text-gray-700">Tampilkan</label>
                            <select
                                className="select select-bordered select-xs"
                                value={itemsPerPage}
                                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                            >
                                <option value={10}>10 data</option>
                                <option value={25}>25 data</option>
                                <option value={50}>50 data</option>
                                <option value={200}>Semua</option>
                            </select>
                        </div>
                        <div className="w-full md:w-auto md:ml-auto">
                            <input
                                type="text"
                                className="input input-bordered input-sm w-full md:w-64"
                                placeholder="Cari NIP atau Nama..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>
                    <form
                        className="flex flex-col sm:flex-row items-start sm:items-center gap-2"
                        onSubmit={(e) => {
                            e.preventDefault()
                            if (!file) return
                            setPreviewOpen(true)
                        }}
                    >
                        <input
                            id="be-import-file"
                            type="file"
                            accept=".xls,.xlsx,.csv"
                            className="file-input file-input-bordered file-input-sm"
                            onChange={(e) => handleSelectFileForPreview(e.target.files?.[0] || null)}
                        />
                        <button
                            type="submit"
                            className={`btn btn-sm btn-primary ${uploading || !file ? 'btn-disabled' : ''}`}
                            disabled={uploading || !file}
                        >
                            {parsingPreview ? 'Membaca file...' : 'Preview & Upload'}
                        </button>
                    </form>
                </div>
                <div className="w-full overflow-x-auto mt-10">
                    <table className="ar-table">
                        <thead>
                            <tr>
                                <th>No</th>
                                <th>NIP</th>
                                <th>Name</th>
                                <th>Bulan</th>
                                <th>Jml Hari Kerja</th>
                                <th>Jml Hari Kerja Pegawai</th>
                                <th>Jml Hari Cuti</th>
                                <th>Jml Hari Lembur</th>
                                <th
                                    className={`cursor-pointer hover:bg-gray-100 select-none ${sortColumn === 'work' ? 'bg-gray-50' : ''}`}
                                    onClick={() => {
                                        if (sortColumn === 'work') {
                                            setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')
                                        } else {
                                            setSortColumn('work')
                                            setSortOrder('asc')
                                        }
                                    }}
                                >
                                    <div className="flex items-center gap-1">
                                        Total Waktu Kerja Pegawai
                                        {sortColumn === 'work' && (sortOrder === 'asc' ? <span>↑</span> : <span>↓</span>)}
                                    </div>
                                </th>
                                <th
                                    className={`cursor-pointer hover:bg-gray-100 select-none ${sortColumn === 'late' ? 'bg-gray-50' : ''}`}
                                    onClick={() => {
                                        if (sortColumn === 'late') {
                                            setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')
                                        } else {
                                            setSortColumn('late')
                                            setSortOrder('asc')
                                        }
                                    }}
                                >
                                    <div className="flex items-center gap-1">
                                        Total Waktu Terlambat
                                        {sortColumn === 'late' && (sortOrder === 'asc' ? <span>↑</span> : <span>↓</span>)}
                                    </div>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {
                                (() => {
                                    const searching = search.trim().length > 0
                                    if (searching && fullData === null) {
                                        return (
                                            <tr>
                                                <td colSpan={10} className="text-center">Memuat semua data untuk pencarian...</td>
                                            </tr>
                                        )
                                    }
                                    let list: any[] = searching ? (fullData || []) : (data?.data || [])
                                    const q = search.toLowerCase()
                                    const filtered = !searching ? list : list.filter((item: any) => {
                                        const nip = String(item.NIP || '').toLowerCase()
                                        const nama = String(item.Nama || '').toLowerCase()
                                        return nip.includes(q) || nama.includes(q)
                                    })
                                    // Apply sorting for Total Waktu columns
                                    const sorted = [...filtered].sort((a, b) => {
                                        const timeA = sortColumn === 'work'
                                            ? Number(a.Total_Waktu_Kerja_Detik) || 0
                                            : Number(a.Total_Waktu_Terlambat_Detik) || 0
                                        const timeB = sortColumn === 'work'
                                            ? Number(b.Total_Waktu_Kerja_Detik) || 0
                                            : Number(b.Total_Waktu_Terlambat_Detik) || 0
                                        return sortOrder === 'asc' ? timeA - timeB : timeB - timeA
                                    })
                                    return sorted.map((item: any, index: number) => (
                                        <tr key={index} className="">
                                            <td>{searching ? index + 1 : ((data?.meta?.current_page - 1) * parseInt(data?.meta?.per_page) + index + 1)}</td>
                                            <td>{item.NIP || '-'}</td>
                                            <td>{item.Nama || '-'}</td>
                                            <td>{item.nama_bulan || '-'}</td>
                                            <td>{item.jumlah_hari_kerja_bulan || '-'}</td>
                                            <td>{item.Jumlah_Hari_Kerja_Pegawai || '-'}</td>
                                            <td>{item.Jumlah_Hari_Cuti || '-'}</td>
                                            <td>{item.Jumlah_Hari_Lembur || '-'}</td>
                                            <td>{formatSecondsHMS(item.Total_Waktu_Kerja_Detik)}</td>
                                            <td>{formatSecondsHMS(item.Total_Waktu_Terlambat_Detik)}</td>
                                        </tr>
                                    ))
                                })()
                            }
                        </tbody>
                    </table>
                </div>
                {/* links */}
                <div className="flex justify-end mt-8">
                    <div className="btn-group">
                        {
                            data?.links?.map((link: any, index: number) =>
                                <button
                                    key={index}
                                    className={`btn ${link.active && 'btn-active'} ${!link.url && 'btn-disabled'} mr-1`}
                                    onClick={() => {
                                        if (link.url) {
                                            api.get(link.url)
                                                .then(res => {
                                                    setData(res.data)
                                                })
                                        }
                                    }}
                                >
                                    <span dangerouslySetInnerHTML={{ __html: link.label }}></span>
                                </button>
                            )
                        }
                    </div>
                </div>
            </div>

            {/* Modal Preview Data Kehadiran Sebelum Simpan */}
            {previewOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !uploading) {
                            setPreviewOpen(false)
                        }
                    }}
                >
                    <div className="w-full max-w-6xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
                        {/* Header */}
                        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
                            <div>
                                <h3 className="text-base font-bold text-slate-900 uppercase">
                                    Preview Data Presensi Sebelum Simpan
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    File: <strong>{file?.name || "-"}</strong>
                                    {file ? ` (${(file.size / 1024).toFixed(1)} KB)` : ""}
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={uploading}
                                onClick={() => setPreviewOpen(false)}
                                className="rounded-lg px-2.5 py-1 text-sm font-bold text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer disabled:opacity-50"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-4 overflow-y-auto flex-1">
                            {parsingPreview ? (
                                <div className="py-12 text-center text-sm text-slate-500">
                                    Membaca dan memvalidasi isi file Excel...
                                </div>
                            ) : previewError ? (
                                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                                    {previewError}
                                </div>
                            ) : (
                                <>
                                    {/* Ringkasan */}
                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
                                            <p className="text-[11px] font-semibold text-emerald-700">Data Baru (Belum Ada)</p>
                                            <p className="mt-1 text-xl font-extrabold text-emerald-800">
                                                {newPreviewRows.length.toLocaleString("id-ID")}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
                                            <p className="text-[11px] font-semibold text-amber-700">Duplikat (Sudah Ada di DB)</p>
                                            <p className="mt-1 text-xl font-extrabold text-amber-800">
                                                {duplicatePreviewRows.length.toLocaleString("id-ID")}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5">
                                            <p className="text-[11px] font-semibold text-[#005baa]">Jumlah Pegawai Unik</p>
                                            <p className="mt-1 text-xl font-extrabold text-[#005baa]">
                                                {previewStats.uniqueEmployees.toLocaleString("id-ID")}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                                            <p className="text-[11px] font-semibold text-slate-500">Rentang Tanggal</p>
                                            <p className="mt-1 text-xs font-bold text-slate-800">
                                                {previewStats.dateRange}
                                            </p>
                                            {previewSkipped > 0 && (
                                                <p className="text-[10px] text-slate-400 mt-0.5">
                                                    {previewSkipped} baris kosong/ganda di file dilewati
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Tab Data Baru vs Duplikat + Pencarian */}
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setPreviewTab("new")}
                                                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                                                    previewTab === "new"
                                                        ? "bg-emerald-600 text-white"
                                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                }`}
                                            >
                                                Data Baru ({newPreviewRows.length.toLocaleString("id-ID")})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setPreviewTab("duplicate")}
                                                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                                                    previewTab === "duplicate"
                                                        ? "bg-amber-600 text-white"
                                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                }`}
                                            >
                                                Duplikat di DB ({duplicatePreviewRows.length.toLocaleString("id-ID")})
                                            </button>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <input
                                                type="text"
                                                value={previewSearch}
                                                onChange={(e) => setPreviewSearch(e.target.value)}
                                                placeholder="Cari NIP, Nama, Tanggal..."
                                                className="input input-bordered input-sm w-full sm:w-64"
                                            />
                                            <span className="text-xs text-slate-500">
                                                Menampilkan{" "}
                                                <strong>{Math.min(100, filteredPreviewRows.length)}</strong> dari{" "}
                                                <strong>{filteredPreviewRows.length.toLocaleString("id-ID")}</strong>
                                            </span>
                                        </div>
                                    </div>

                                    {/* Tabel Preview */}
                                    <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-[45vh]">
                                        <table className="w-full border-collapse text-left text-xs">
                                            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-600">
                                                <tr>
                                                    <th className="px-3 py-2.5 text-center">No</th>
                                                    <th className="px-3 py-2.5">NIP</th>
                                                    <th className="px-3 py-2.5">Nama</th>
                                                    <th className="px-3 py-2.5">Jenis</th>
                                                    <th className="px-3 py-2.5 whitespace-nowrap">Tanggal</th>
                                                    <th className="px-3 py-2.5 whitespace-nowrap">Jam Kerja</th>
                                                    <th className="px-3 py-2.5 whitespace-nowrap">Jam Total</th>
                                                    <th className="px-3 py-2.5 whitespace-nowrap">Terlambat</th>
                                                    <th className="px-3 py-2.5 whitespace-nowrap">Lembur</th>
                                                    <th className="px-3 py-2.5 whitespace-nowrap">Check-IN / OUT</th>
                                                    <th className="px-3 py-2.5 text-center">Tipe</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                                {filteredPreviewRows.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={11} className="px-4 py-8 text-center text-slate-400">
                                                            {previewTab === "new"
                                                                ? "Tidak ada data baru (semua baris sudah ada di database)."
                                                                : "Tidak ada data duplikat di database."}
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    filteredPreviewRows.slice(0, 100).map((r, idx) => (
                                                        <tr key={`${r.nip}-${r.tanggal}-${idx}`} className="hover:bg-slate-50/70">
                                                            <td className="px-3 py-2 text-center font-mono text-slate-400">{idx + 1}</td>
                                                            <td className="px-3 py-2 font-mono whitespace-nowrap">{r.nip}</td>
                                                            <td className="px-3 py-2 font-semibold text-slate-800 whitespace-nowrap">{r.nama}</td>
                                                            <td className="px-3 py-2 whitespace-nowrap">{r.jenisPegawai}</td>
                                                            <td className="px-3 py-2 font-mono whitespace-nowrap">{r.tanggal}</td>
                                                            <td className="px-3 py-2 font-mono whitespace-nowrap">{r.jamMasuk} - {r.jamPulang}</td>
                                                            <td className="px-3 py-2 font-mono whitespace-nowrap">{r.jamTotal}</td>
                                                            <td className="px-3 py-2 font-mono whitespace-nowrap">{r.terlambat}</td>
                                                            <td className="px-3 py-2 font-mono whitespace-nowrap">{r.lembur}</td>
                                                            <td className="px-3 py-2 font-mono whitespace-nowrap">{r.checkIn} / {r.checkOut}</td>
                                                            <td className="px-3 py-2 text-center whitespace-nowrap">
                                                                <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                                                                    {r.tipeAbsen}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/60">
                            <div className="flex flex-col gap-1">
                                {duplicatePreviewRows.length > 0 ? (
                                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={overwriteExisting}
                                            onChange={(e) => setOverwriteExisting(e.target.checked)}
                                            className="checkbox checkbox-xs checkbox-primary"
                                        />
                                        <span>
                                            Perbarui juga {duplicatePreviewRows.length.toLocaleString("id-ID")} data yang sudah ada di DB
                                        </span>
                                    </label>
                                ) : (
                                    <p className="text-[11px] text-slate-500">
                                        Data duplikat (NIP &amp; Tanggal sama) otomatis dilewati.
                                    </p>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={uploading}
                                    onClick={() => setPreviewOpen(false)}
                                    className="btn btn-sm btn-ghost"
                                >
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    disabled={
                                        uploading ||
                                        parsingPreview ||
                                        Boolean(previewError) ||
                                        (newPreviewRows.length === 0 && !overwriteExisting)
                                    }
                                    onClick={handleConfirmUpload}
                                    className="btn btn-sm btn-primary"
                                >
                                    {uploading
                                        ? "Menyimpan..."
                                        : newPreviewRows.length === 0 && !overwriteExisting
                                        ? "Tidak Ada Data Baru"
                                        : overwriteExisting
                                        ? `Simpan & Perbarui (${previewRows.length.toLocaleString("id-ID")} baris)`
                                        : `Simpan Data Baru (${newPreviewRows.length.toLocaleString("id-ID")} baris)`}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}