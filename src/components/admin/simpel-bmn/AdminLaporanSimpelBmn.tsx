"use client";

import { useCallback, useEffect, useState } from "react";
import api from "@/utils/api";
import PaginationBar from "@/components/common/PaginationBar";
import { FileDown, FileSpreadsheet, Search } from "lucide-react";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

const SIMPEL_URL = process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN;

const MONTHS = [
    { id: 1, name: "Januari" },
    { id: 2, name: "Februari" },
    { id: 3, name: "Maret" },
    { id: 4, name: "April" },
    { id: 5, name: "Mei" },
    { id: 6, name: "Juni" },
    { id: 7, name: "Juli" },
    { id: 8, name: "Agustus" },
    { id: 9, name: "September" },
    { id: 10, name: "Oktober" },
    { id: 11, name: "November" },
    { id: 12, name: "Desember" },
];

function getStatusTl(item: any): string {
    if (item.is_fixed === 1 || item.is_fixed === true) return "Selesai diperbaiki";
    if (item.is_fixed === 0 || item.is_fixed === false) return "Tidak dapat diperbaiki";
    const lastDispo = item.new_pemeliharaan?.disposisi_new_pemeliharaan?.[0];
    if (lastDispo?.status === "done") return "Selesai diperbaiki";
    if (lastDispo?.status === "rb") return "Rusak Berat (RB)";
    return "Belum ditentukan";
}

export default function AdminLaporanSimpelBmn() {
    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);

    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [total, setTotal] = useState(0);

    const [mode, setMode] = useState<"tiket" | "status" | "month">("tiket");
    const [ticketInput, setTicketInput] = useState("");
    const [ticket, setTicket] = useState("");
    const [status, setStatus] = useState("");
    const [month, setMonth] = useState("");
    const [year, setYear] = useState(String(new Date().getFullYear()));

    const fetchLaporan = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`${SIMPEL_URL}/api/admin/laporan`, {
                params: {
                    page,
                    per_page: perPage,
                    ...(mode === "tiket" && ticket ? { ticket } : {}),
                    ...(mode === "status" && status ? { status } : {}),
                    ...(mode === "month" && month ? { month, year } : {}),
                },
            });
            setItems(Array.isArray(res.data?.data) ? res.data.data : []);
            setTotal(Number(res.data?.total || 0));
        } catch (err) {
            console.error("Gagal memuat laporan:", err);
        } finally {
            setLoading(false);
        }
    }, [page, perPage, mode, ticket, status, month, year]);

    useEffect(() => {
        fetchLaporan();
    }, [fetchLaporan]);

    const fetchAllForExport = async (): Promise<any[]> => {
        const res = await api.get(`${SIMPEL_URL}/api/admin/laporan`, {
            params: {
                export: 1,
                ...(mode === "tiket" && ticket ? { ticket } : {}),
                ...(mode === "status" && status ? { status } : {}),
                ...(mode === "month" && month ? { month, year } : {}),
            },
        });
        return Array.isArray(res.data?.data) ? res.data.data : [];
    };

    const handleExportExcel = async () => {
        setExporting(true);
        try {
            const rows = await fetchAllForExport();
            const sheetData = rows.map((item, idx) => ({
                No: idx + 1,
                Tiket: item.new_pemeliharaan?.code || "-",
                "Yang Mengajukan": item.new_pemeliharaan?.pelapor?.name || "-",
                "Kode Barang": item.barang?.kode || "-",
                NUP: item.barang?.nup ?? "-",
                "Nama Barang": item.barang?.nama || "-",
                Keluhan: item.keluhan || "-",
                Lokasi: item.lokasi || item.barang?.lokasi || "-",
                Petugas: item.new_pemeliharaan?.petugas?.name || "Belum ditentukan",
                "Status TL": getStatusTl(item),
                "Tanggal Pengajuan": item.new_pemeliharaan?.created_at
                    ? new Date(item.new_pemeliharaan.created_at).toLocaleString("id-ID")
                    : "-",
                Status: (item.new_pemeliharaan?.status || "open").toUpperCase(),
            }));

            const ws = XLSX.utils.json_to_sheet(sheetData);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Laporan SIMPEL-BMN");
            XLSX.writeFile(wb, `laporan-simpel-bmn-${new Date().toISOString().slice(0, 10)}.xlsx`);
        } finally {
            setExporting(false);
        }
    };

    const handleExportPdf = async () => {
        setExporting(true);
        try {
            const rows = await fetchAllForExport();
            const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
            doc.setFont("helvetica", "bold");
            doc.setFontSize(13);
            doc.text("LAPORAN PEMELIHARAAN BMN — SIMPEL-BMN", 14, 15);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.text(`BBPOM di Mataram • Total: ${rows.length} item`, 14, 21);

            autoTable(doc, {
                startY: 25,
                head: [[
                    "No",
                    "Tiket",
                    "Pelapor",
                    "Kode",
                    "NUP",
                    "Nama Barang",
                    "Keluhan",
                    "Petugas",
                    "Status TL",
                    "Tanggal",
                    "Status",
                ]],
                body: rows.map((item, idx) => [
                    String(idx + 1),
                    item.new_pemeliharaan?.code || "-",
                    item.new_pemeliharaan?.pelapor?.name || "-",
                    item.barang?.kode || "-",
                    String(item.barang?.nup ?? "-"),
                    item.barang?.nama || "-",
                    item.keluhan || "-",
                    item.new_pemeliharaan?.petugas?.name || "Belum ditentukan",
                    getStatusTl(item),
                    item.new_pemeliharaan?.created_at
                        ? new Date(item.new_pemeliharaan.created_at).toLocaleDateString("id-ID")
                        : "-",
                    (item.new_pemeliharaan?.status || "open").toUpperCase(),
                ]),
                styles: { fontSize: 7.5, cellPadding: 2 },
                headStyles: { fillColor: [13, 148, 136], textColor: 255 },
            });

            doc.save(`laporan-simpel-bmn-${new Date().toISOString().slice(0, 10)}.pdf`);
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-lg font-extrabold text-slate-900 uppercase">
                        Laporan Pemeliharaan BMN
                    </h2>
                    <p className="text-xs text-slate-500">
                        Rekap detail pemeliharaan per aset BMN sesuai format laporan Laravel SIMPEL-BMN.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={exporting || total === 0}
                        onClick={handleExportExcel}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition disabled:opacity-50 cursor-pointer"
                    >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        Download xlsx
                    </button>
                    <button
                        type="button"
                        disabled={exporting || total === 0}
                        onClick={handleExportPdf}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#005baa] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#00448a] transition disabled:opacity-50 cursor-pointer"
                    >
                        <FileDown className="h-3.5 w-3.5" />
                        Export PDF
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
                {/* Filter Toolbar mengikuti laporan/index.blade.php */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        setPage(1);
                        setTicket(ticketInput.trim());
                    }}
                    className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2"
                >
                    <select
                        value={mode}
                        onChange={(e) => {
                            setMode(e.target.value as any);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                        <option value="tiket">Filter: Tiket</option>
                        <option value="status">Filter: Status</option>
                        <option value="month">Filter: Bulan</option>
                    </select>

                    {mode === "tiket" && (
                        <>
                            <div className="relative flex-1 min-w-[200px]">
                                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={ticketInput}
                                    onChange={(e) => setTicketInput(e.target.value)}
                                    placeholder="Cari berdasarkan kode tiket..."
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs text-slate-800 focus:bg-white focus:border-teal-500 focus:outline-none"
                                />
                            </div>
                            <button
                                type="submit"
                                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                            >
                                Cari
                            </button>
                        </>
                    )}

                    {mode === "status" && (
                        <select
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                setPage(1);
                            }}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                        >
                            <option value="">== Semua ==</option>
                            <option value="open">Open (Proses)</option>
                            <option value="closed">Closed (Selesai)</option>
                        </select>
                    )}

                    {mode === "month" && (
                        <>
                            <select
                                value={month}
                                onChange={(e) => {
                                    setMonth(e.target.value);
                                    setPage(1);
                                }}
                                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                            >
                                <option value="">== Semua Bulan ==</option>
                                {MONTHS.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.name}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={year}
                                onChange={(e) => {
                                    setYear(e.target.value);
                                    setPage(1);
                                }}
                                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                            >
                                {[2024, 2025, 2026, 2027].map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </>
                    )}
                </form>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs min-w-[1040px]">
                        <thead>
                            <tr className="bg-slate-100 text-slate-600 uppercase text-[11px] font-bold border-b-2 border-teal-500 text-center">
                                <th className="px-3 py-3">No</th>
                                <th className="px-3 py-3">Tiket</th>
                                <th className="px-3 py-3 text-left">Yang Mengajukan</th>
                                <th className="px-3 py-3">Kode Barang</th>
                                <th className="px-3 py-3">NUP</th>
                                <th className="px-3 py-3 text-left">Nama Barang</th>
                                <th className="px-3 py-3 text-left">Keluhan</th>
                                <th className="px-3 py-3">Petugas</th>
                                <th className="px-3 py-3">Status TL</th>
                                <th className="px-3 py-3">Tgl Pengajuan</th>
                                <th className="px-3 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={11} className="px-4 py-10 text-center text-slate-400">
                                        Memuat laporan...
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={11} className="px-4 py-10 text-center text-slate-400 italic">
                                        Tidak ada data laporan.
                                    </td>
                                </tr>
                            ) : (
                                items.map((item, idx) => {
                                    const tl = getStatusTl(item);
                                    const st = item.new_pemeliharaan?.status || "open";
                                    return (
                                        <tr key={item.id} className="odd:bg-slate-50/60 hover:bg-slate-100/80">
                                            <td className="px-3 py-2.5 text-center text-slate-500">
                                                {(page - 1) * perPage + idx + 1}
                                            </td>
                                            <td className="px-3 py-2.5 text-center font-mono font-bold text-[#005baa]">
                                                {item.new_pemeliharaan?.code || "-"}
                                            </td>
                                            <td className="px-3 py-2.5 font-semibold text-slate-800">
                                                {item.new_pemeliharaan?.pelapor?.name || "-"}
                                            </td>
                                            <td className="px-3 py-2.5 text-center font-mono text-slate-700">
                                                {item.barang?.kode || "-"}
                                            </td>
                                            <td className="px-3 py-2.5 text-center tabular-nums">
                                                {item.barang?.nup ?? "-"}
                                            </td>
                                            <td className="px-3 py-2.5 font-semibold text-slate-900">
                                                {item.barang?.nama || "-"}
                                            </td>
                                            <td className="px-3 py-2.5 text-slate-600 max-w-xs">
                                                {item.keluhan || "-"}
                                            </td>
                                            <td className="px-3 py-2.5 text-center text-slate-700">
                                                {item.new_pemeliharaan?.petugas?.name || (
                                                    <span className="text-rose-500 text-[11px]">Belum ditentukan</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5 text-center">
                                                <span
                                                    className={
                                                        tl === "Belum ditentukan"
                                                            ? "text-rose-500 text-[11px]"
                                                            : "font-semibold text-slate-700"
                                                    }
                                                >
                                                    {tl}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-center whitespace-nowrap text-slate-500">
                                                {item.new_pemeliharaan?.created_at
                                                    ? new Date(item.new_pemeliharaan.created_at).toLocaleString("id-ID", {
                                                          day: "2-digit",
                                                          month: "2-digit",
                                                          year: "2-digit",
                                                          hour: "2-digit",
                                                          minute: "2-digit",
                                                      })
                                                    : "-"}
                                            </td>
                                            <td className="px-3 py-2.5 text-center">
                                                <span
                                                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                                        st === "closed"
                                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                            : "bg-amber-50 text-amber-700 border border-amber-200"
                                                    }`}
                                                >
                                                    {st}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })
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
                    itemLabel="laporan"
                />
            </div>
        </div>
    );
}
