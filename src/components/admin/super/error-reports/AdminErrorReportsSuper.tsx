"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import {
    AlertCircle,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    FileDown,
    Image as ImageIcon,
    MessageSquareText,
    Search,
    Trash2,
    Wrench,
    X,
} from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import api from "@/utils/axios";
import { showAlert } from "@/features/alertSlice";

interface ErrorReportItem {
    id: number;
    user_id: string;
    site_id: number | null;
    module_name: string;
    description: string;
    screenshot_path: string | null;
    screenshot_url: string | null;
    screenshots?: string[] | null;
    screenshot_urls?: string[];
    status: "open" | "in_progress" | "resolved";
    admin_note: string | null;
    created_at: string;
    updated_at: string;
    user?: {
        id: string;
        name: string;
        call_name?: string | null;
        email?: string | null;
    } | null;
}

interface SummaryCounts {
    total: number;
    open: number;
    in_progress: number;
    resolved: number;
}

const STATUS_META: Record<
    string,
    { label: string; className: string; icon: typeof Clock }
> = {
    open: {
        label: "Menunggu",
        className: "bg-amber-50 text-amber-700 border-amber-200",
        icon: Clock,
    },
    in_progress: {
        label: "Diproses",
        className: "bg-blue-50 text-[#005baa] border-blue-200",
        icon: Wrench,
    },
    resolved: {
        label: "Selesai",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
        icon: CheckCircle2,
    },
};

function getReportScreenshots(item: ErrorReportItem): string[] {
    if (Array.isArray(item.screenshot_urls) && item.screenshot_urls.length > 0) {
        return item.screenshot_urls;
    }
    return item.screenshot_url ? [item.screenshot_url] : [];
}

function formatDateTime(iso: string): string {
    try {
        return new Date(iso).toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return iso;
    }
}

export default function AdminErrorReportsSuper() {
    const dispatch = useDispatch();
    const authUrl = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000";

    const [reports, setReports] = useState<ErrorReportItem[]>([]);
    const [summary, setSummary] = useState<SummaryCounts>({
        total: 0,
        open: 0,
        in_progress: 0,
        resolved: 0,
    });
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Filter state
    const [searchQuery, setSearchQuery] = useState("");
    const [filterModule, setFilterModule] = useState("all");
    const [filterStatus, setFilterStatus] = useState("all");

    // Modal Respon / Ubah Status
    const [respondTarget, setRespondTarget] = useState<ErrorReportItem | null>(null);
    const [statusValue, setStatusValue] = useState<"open" | "in_progress" | "resolved">("open");
    const [adminNote, setAdminNote] = useState("");
    const [savingRespond, setSavingRespond] = useState(false);

    // Modal Preview & Delete
    const [previewGallery, setPreviewGallery] = useState<{ urls: string[]; index: number } | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ErrorReportItem | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [isExportingPdf, setIsExportingPdf] = useState(false);

    const fetchReports = useCallback(async () => {
        setLoading(true);
        setErrorMsg(null);
        try {
            const res = await api.get(`${authUrl}/api/super/error-reports`);
            const list: ErrorReportItem[] = Array.isArray(res.data?.data) ? res.data.data : [];
            setReports(list);
            if (res.data?.summary) {
                setSummary(res.data.summary);
            } else {
                setSummary({
                    total: list.length,
                    open: list.filter((i) => i.status === "open").length,
                    in_progress: list.filter((i) => i.status === "in_progress").length,
                    resolved: list.filter((i) => i.status === "resolved").length,
                });
            }
        } catch (err: any) {
            console.error("Gagal memuat laporan eror superadmin:", err);
            setErrorMsg(
                err?.response?.data?.message || "Gagal memuat daftar laporan eror."
            );
        } finally {
            setLoading(false);
        }
    }, [authUrl]);

    useEffect(() => {
        fetchReports();
    }, [fetchReports]);

    const recalcSummary = (list: ErrorReportItem[]) => {
        setSummary({
            total: list.length,
            open: list.filter((i) => i.status === "open").length,
            in_progress: list.filter((i) => i.status === "in_progress").length,
            resolved: list.filter((i) => i.status === "resolved").length,
        });
    };

    const moduleOptions = useMemo(() => {
        const set = new Set<string>();
        reports.forEach((r) => {
            if (r.module_name) set.add(r.module_name);
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [reports]);

    const filteredReports = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return reports.filter((item) => {
            if (filterStatus !== "all" && item.status !== filterStatus) return false;
            if (filterModule !== "all" && item.module_name !== filterModule) return false;
            if (q) {
                const hay = [
                    item.module_name,
                    item.description,
                    item.admin_note,
                    item.user?.name,
                    item.user?.call_name,
                    item.user?.email,
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [reports, searchQuery, filterModule, filterStatus]);

    const openRespondModal = (item: ErrorReportItem) => {
        setRespondTarget(item);
        setStatusValue(item.status || "open");
        setAdminNote(item.admin_note || "");
    };

    const handleSaveRespond = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!respondTarget || savingRespond) return;
        setSavingRespond(true);
        try {
            const res = await api.patch(
                `${authUrl}/api/super/error-reports/${respondTarget.id}`,
                {
                    status: statusValue,
                    admin_note: adminNote.trim() || null,
                }
            );
            const updated: ErrorReportItem | undefined = res.data?.data;
            if (updated) {
                const nextList = reports.map((r) => (r.id === updated.id ? updated : r));
                setReports(nextList);
                recalcSummary(nextList);
            } else {
                await fetchReports();
            }
            setRespondTarget(null);
            dispatch(
                showAlert({
                    type: "success",
                    message: "Respon Tersimpan",
                    description: "Status dan catatan tindak lanjut laporan eror berhasil diperbarui.",
                })
            );
        } catch (err: any) {
            const msg =
                err?.response?.data?.message || "Gagal memperbarui status laporan eror.";
            dispatch(showAlert({ type: "error", message: "Gagal Menyimpan", description: msg }));
        } finally {
            setSavingRespond(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget || deleting) return;
        setDeleting(true);
        try {
            await api.delete(`${authUrl}/api/error-reports/${deleteTarget.id}`);
            const nextList = reports.filter((r) => r.id !== deleteTarget.id);
            setReports(nextList);
            recalcSummary(nextList);
            setDeleteTarget(null);
            dispatch(
                showAlert({
                    type: "success",
                    message: "Laporan Dihapus",
                    description: "Laporan eror berhasil dihapus.",
                })
            );
        } catch (err: any) {
            const msg = err?.response?.data?.message || "Gagal menghapus laporan eror.";
            dispatch(showAlert({ type: "error", message: "Gagal Menghapus", description: msg }));
        } finally {
            setDeleting(false);
        }
    };

    const handleExportPdf = () => {
        if (isExportingPdf) return;
        if (filteredReports.length === 0) {
            dispatch(
                showAlert({
                    type: "error",
                    message: "Tidak Ada Data",
                    description: "Tidak ada laporan eror yang dapat diekspor ke PDF.",
                })
            );
            return;
        }

        setIsExportingPdf(true);
        try {
            const doc = new jsPDF({
                orientation: "landscape",
                unit: "mm",
                format: "a4",
            });

            const pageWidth = doc.internal.pageSize.getWidth();
            const nowLabel = new Date().toLocaleString("id-ID", {
                day: "2-digit",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });

            // Header judul
            doc.setFont("helvetica", "bold");
            doc.setFontSize(13);
            doc.setTextColor(15, 23, 42);
            doc.text("LAPORAN KENDALA / EROR APLIKASI", 14, 15);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(71, 85, 105);
            doc.text("Balai Besar POM di Mataram — Portal SI MANDALIKA", 14, 20.5);
            doc.text(`Dicetak: ${nowLabel}`, pageWidth - 14, 15, { align: "right" });

            // Ringkasan filter & jumlah
            const moduleLabel =
                filterModule === "all" ? "Semua Aplikasi / Modul" : filterModule;
            const statusLabel =
                filterStatus === "all"
                    ? "Semua Status"
                    : STATUS_META[filterStatus]?.label || filterStatus;
            const filterText = [
                `Aplikasi / Modul: ${moduleLabel}`,
                `Status: ${statusLabel}`,
                ...(searchQuery.trim() ? [`Pencarian: "${searchQuery.trim()}"`] : []),
            ].join("  |  ");

            const countOpen = filteredReports.filter((r) => r.status === "open").length;
            const countInProgress = filteredReports.filter((r) => r.status === "in_progress").length;
            const countResolved = filteredReports.filter((r) => r.status === "resolved").length;

            doc.setFontSize(8.5);
            doc.setTextColor(51, 65, 85);
            doc.text(filterText, 14, 26.5);
            doc.text(
                `Total: ${filteredReports.length} laporan   •   Menunggu: ${countOpen}   •   Diproses: ${countInProgress}   •   Selesai: ${countResolved}`,
                14,
                31.5
            );

            const body = filteredReports.map((item, idx) => {
                const reporterName = item.user?.call_name || item.user?.name || "-";
                const reporterEmail = item.user?.email ? `\n${item.user.email}` : "";
                const stLabel = STATUS_META[item.status]?.label || item.status;
                return [
                    String(idx + 1),
                    item.module_name || "-",
                    `${reporterName}${reporterEmail}`,
                    item.description || "-",
                    item.admin_note?.trim() || "-",
                    stLabel,
                    formatDateTime(item.created_at),
                ];
            });

            autoTable(doc, {
                startY: 35,
                head: [[
                    "No",
                    "Aplikasi / Modul",
                    "Pelapor",
                    "Uraian Kendala",
                    "Respon Super Admin",
                    "Status",
                    "Tanggal",
                ]],
                body,
                styles: {
                    font: "helvetica",
                    fontSize: 8,
                    cellPadding: 2.4,
                    textColor: [30, 41, 59],
                    overflow: "linebreak",
                    valign: "top",
                },
                headStyles: {
                    fillColor: [0, 91, 170],
                    textColor: [255, 255, 255],
                    fontStyle: "bold",
                    fontSize: 8,
                },
                alternateRowStyles: {
                    fillColor: [248, 250, 252],
                },
                columnStyles: {
                    0: { cellWidth: 10, halign: "center" },
                    1: { cellWidth: 32, fontStyle: "bold" },
                    2: { cellWidth: 42 },
                    3: { cellWidth: 76 },
                    4: { cellWidth: 54 },
                    5: { cellWidth: 23, fontStyle: "bold", halign: "center" },
                    6: { cellWidth: 32 },
                },
                didParseCell: (hookData) => {
                    if (hookData.section === "body" && hookData.column.index === 5) {
                        const raw = String(hookData.cell.raw || "");
                        if (raw === "Selesai") {
                            hookData.cell.styles.textColor = [4, 120, 87];
                        } else if (raw === "Diproses") {
                            hookData.cell.styles.textColor = [0, 91, 170];
                        } else {
                            hookData.cell.styles.textColor = [180, 83, 9];
                        }
                    }
                },
                didDrawPage: (data) => {
                    const pageCount = doc.getNumberOfPages();
                    const pageHeight = doc.internal.pageSize.getHeight();
                    doc.setFontSize(7.5);
                    doc.setTextColor(148, 163, 184);
                    doc.text(
                        `Halaman ${data.pageNumber} dari ${pageCount}`,
                        pageWidth - 14,
                        pageHeight - 8,
                        { align: "right" }
                    );
                    doc.text("SI MANDALIKA — BBPOM di Mataram", 14, pageHeight - 8);
                },
            });

            const fileDate = new Date().toISOString().slice(0, 10);
            doc.save(`laporan-eror-simandalika-${fileDate}.pdf`);
        } catch (err) {
            console.error("Gagal export PDF laporan eror:", err);
            dispatch(
                showAlert({
                    type: "error",
                    message: "Gagal Ekspor PDF",
                    description: "Terjadi kendala saat membuat file PDF laporan eror.",
                })
            );
        } finally {
            setIsExportingPdf(false);
        }
    };

    return (
        <div className="space-y-5">
            {/* Header Bar (selaras dengan Admin Panel Super Admin) */}
            <div className="bg-white rounded-2xl shadow px-6 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base sm:text-xl font-semibold text-gray-800 uppercase">
                    Manajemen Laporan Eror Aplikasi
                </h2>
                <div className="flex items-center gap-3">
                    <span className="hidden sm:inline-block text-xs font-medium text-gray-400 uppercase tracking-wider">
                        Admin Panel Super Admin
                    </span>
                    <button
                        type="button"
                        onClick={handleExportPdf}
                        disabled={isExportingPdf || loading || filteredReports.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <FileDown className="h-3.5 w-3.5" />
                        {isExportingPdf ? "Mengekspor..." : "Export PDF"}
                    </button>
                </div>
            </div>

            {/* Ringkasan Status (klik untuk filter cepat) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                    type="button"
                    onClick={() => setFilterStatus("all")}
                    className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                        filterStatus === "all"
                            ? "border-[#005baa] bg-blue-50/50 shadow-xs"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                >
                    <p className="text-xs font-semibold text-slate-500">Total Laporan</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{summary.total}</p>
                </button>
                <button
                    type="button"
                    onClick={() => setFilterStatus("open")}
                    className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                        filterStatus === "open"
                            ? "border-amber-400 bg-amber-50/60 shadow-xs"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                >
                    <p className="text-xs font-semibold text-amber-700">Menunggu</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-amber-700">{summary.open}</p>
                </button>
                <button
                    type="button"
                    onClick={() => setFilterStatus("in_progress")}
                    className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                        filterStatus === "in_progress"
                            ? "border-blue-400 bg-blue-50/60 shadow-xs"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                >
                    <p className="text-xs font-semibold text-[#005baa]">Diproses</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-[#005baa]">{summary.in_progress}</p>
                </button>
                <button
                    type="button"
                    onClick={() => setFilterStatus("resolved")}
                    className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                        filterStatus === "resolved"
                            ? "border-emerald-400 bg-emerald-50/60 shadow-xs"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                >
                    <p className="text-xs font-semibold text-emerald-700">Selesai</p>
                    <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">{summary.resolved}</p>
                </button>
            </div>

            {/* Kontainer Utama */}
            <div className="bg-white rounded-2xl shadow p-5 sm:p-6 space-y-4">
                <p className="text-xs text-slate-500">
                    Kelola seluruh laporan kendala/eror dari pegawai. Perubahan status dan catatan respon di sini otomatis tampil di halaman Lapor Eror milik pelapor.
                </p>

                {/* Filter Toolbar */}
                <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 min-w-[200px] sm:max-w-sm">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari pelapor, modul, atau kendala..."
                            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        />
                    </div>

                    <select
                        value={filterModule}
                        onChange={(e) => setFilterModule(e.target.value)}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                    >
                        <option value="all">Semua Aplikasi / Modul</option>
                        {moduleOptions.map((mod) => (
                            <option key={mod} value={mod}>
                                {mod}
                            </option>
                        ))}
                    </select>

                    <select
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                    >
                        <option value="all">Semua Status</option>
                        <option value="open">Menunggu</option>
                        <option value="in_progress">Diproses</option>
                        <option value="resolved">Selesai</option>
                    </select>

                    <span className="ml-auto text-xs text-slate-500">
                        Menampilkan <strong className="text-slate-800">{filteredReports.length}</strong> laporan
                    </span>
                </div>

                {errorMsg && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                        {errorMsg}
                    </div>
                )}

                {/* Tabel Laporan */}
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full border-collapse text-left text-xs">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                                <th className="w-12 px-4 py-3 text-center">No</th>
                                <th className="px-4 py-3">Aplikasi / Modul</th>
                                <th className="px-4 py-3">Pelapor</th>
                                <th className="px-4 py-3">Kendala &amp; Respon</th>
                                <th className="px-4 py-3 text-center">Screenshot</th>
                                <th className="px-4 py-3 text-center">Status</th>
                                <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                                <th className="px-4 py-3 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan={8} className="py-12 text-center text-slate-400">
                                        Memuat data laporan eror...
                                    </td>
                                </tr>
                            ) : filteredReports.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="py-12 text-center text-slate-400">
                                        Tidak ada laporan eror yang sesuai filter.
                                    </td>
                                </tr>
                            ) : (
                                filteredReports.map((item, idx) => {
                                    const meta = STATUS_META[item.status] || STATUS_META.open;
                                    const StatusIcon = meta.icon;

                                    return (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-slate-50/70 transition-colors align-top"
                                        >
                                            <td className="px-4 py-3.5 text-center font-mono text-slate-400">
                                                {idx + 1}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span className="inline-flex rounded-lg bg-blue-50 border border-blue-100 px-2.5 py-1 text-[11px] font-bold text-[#005baa] whitespace-nowrap">
                                                    {item.module_name}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <div className="font-semibold text-slate-800">
                                                    {item.user?.call_name || item.user?.name || "-"}
                                                </div>
                                                {item.user?.email && (
                                                    <div className="text-[11px] text-slate-400">
                                                        {item.user.email}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 max-w-md">
                                                <p className="whitespace-pre-line leading-relaxed text-slate-800">
                                                    {item.description}
                                                </p>
                                                {item.admin_note && (
                                                    <div className="mt-2 rounded-lg bg-blue-50/60 border border-blue-100 px-2.5 py-1.5 text-[11px] text-slate-700">
                                                        <strong className="text-[#005baa]">Respon Super Admin:</strong>{" "}
                                                        {item.admin_note}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                {(() => {
                                                    const imgs = getReportScreenshots(item);
                                                    if (imgs.length === 0) {
                                                        return (
                                                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-300">
                                                                <ImageIcon className="h-3.5 w-3.5" />
                                                                -
                                                            </span>
                                                        );
                                                    }
                                                    return (
                                                        <div className="inline-flex items-center justify-center gap-1.5">
                                                            {imgs.slice(0, 2).map((url, imgIdx) => (
                                                                <button
                                                                    key={`${item.id}-adm-img-${imgIdx}`}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setPreviewGallery({ urls: imgs, index: imgIdx })
                                                                    }
                                                                    className="group relative inline-block overflow-hidden rounded-lg border border-slate-200 bg-slate-50 cursor-pointer"
                                                                    title={`Lihat screenshot ${imgIdx + 1} dari ${imgs.length}`}
                                                                >
                                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                    <img
                                                                        src={url}
                                                                        alt={`Screenshot ${imgIdx + 1}`}
                                                                        className="h-12 w-14 object-cover transition group-hover:scale-105"
                                                                    />
                                                                    {imgIdx === 1 && imgs.length > 2 && (
                                                                        <span className="absolute inset-0 flex items-center justify-center bg-slate-900/65 text-xs font-extrabold text-white">
                                                                            +{imgs.length - 2}
                                                                        </span>
                                                                    )}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    );
                                                })()}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <span
                                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${meta.className}`}
                                                >
                                                    <StatusIcon className="h-3 w-3" />
                                                    {meta.label}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                                                {formatDateTime(item.created_at)}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                {item.status === "resolved" ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                                                        <CheckCircle2 className="h-3 w-3" />
                                                        Selesai
                                                    </span>
                                                ) : (
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openRespondModal(item)}
                                                            className="inline-flex items-center gap-1 rounded-lg bg-[#005baa] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#00448a] transition cursor-pointer whitespace-nowrap"
                                                        >
                                                            <MessageSquareText className="h-3.5 w-3.5" />
                                                            <span>Respon</span>
                                                        </button>
                                                        {item.status === "open" &&
                                                            !(item.admin_note && item.admin_note.trim() !== "") &&
                                                            !String(item.description || "").includes("[Keluhan Lanjutan") && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setDeleteTarget(item)}
                                                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                                                                    title="Hapus laporan"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal Respon & Ubah Status (Khusus Super Admin) */}
            {respondTarget && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !savingRespond) {
                            setRespondTarget(null);
                        }
                    }}
                >
                    <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Tindak Lanjut &amp; Respon Laporan Eror
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Modul <strong>{respondTarget.module_name}</strong> • Pelapor:{" "}
                                    {respondTarget.user?.call_name || respondTarget.user?.name || "-"}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => !savingRespond && setRespondTarget(null)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveRespond} className="p-6 space-y-4 text-xs">
                            {/* Ringkasan Kendala */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Kendala yang Dilaporkan
                                </div>
                                <p className="whitespace-pre-line text-xs leading-relaxed text-slate-800">
                                    {respondTarget.description}
                                </p>
                                {(() => {
                                    const imgs = getReportScreenshots(respondTarget);
                                    if (imgs.length === 0) return null;
                                    return (
                                        <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
                                            {imgs.map((url, idx) => (
                                                <button
                                                    key={`resp-img-${idx}`}
                                                    type="button"
                                                    onClick={() => setPreviewGallery({ urls: imgs, index: idx })}
                                                    className="overflow-hidden rounded-lg border border-slate-200 bg-white aspect-[4/3] cursor-pointer"
                                                    title={`Klik untuk memperbesar (${idx + 1}/${imgs.length})`}
                                                >
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img
                                                        src={url}
                                                        alt={`Screenshot kendala ${idx + 1}`}
                                                        className="h-full w-full object-cover hover:scale-105 transition"
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* Status Penanganan */}
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1.5">
                                    Status Penanganan <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    value={statusValue}
                                    onChange={(e) =>
                                        setStatusValue(
                                            e.target.value as "open" | "in_progress" | "resolved"
                                        )
                                    }
                                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-800 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                >
                                    <option value="open">Menunggu</option>
                                    <option value="in_progress">Diproses</option>
                                    <option value="resolved">Selesai</option>
                                </select>
                            </div>

                            {/* Catatan Respon */}
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1.5">
                                    Catatan Respon / Tindak Lanjut
                                </label>
                                <textarea
                                    rows={3}
                                    value={adminNote}
                                    onChange={(e) => setAdminNote(e.target.value)}
                                    placeholder="Tuliskan tanggapan atau keterangan perbaikan yang akan tampil di halaman pelapor..."
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    disabled={savingRespond}
                                    onClick={() => setRespondTarget(null)}
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingRespond}
                                    className="rounded-xl bg-[#005baa] px-5 py-2 text-xs font-semibold text-white hover:bg-[#00448a] transition disabled:opacity-60 cursor-pointer"
                                >
                                    {savingRespond ? "Menyimpan..." : "Simpan Status & Respon"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Preview Galeri Screenshot */}
            {previewGallery && previewGallery.urls.length > 0 && (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-[2px]"
                    onClick={() => setPreviewGallery(null)}
                >
                    <div
                        className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-white p-2 shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setPreviewGallery(null)}
                            className="absolute right-3 top-3 z-10 rounded-full bg-slate-900/75 p-1.5 text-white hover:bg-slate-900 cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                        </button>

                        {previewGallery.urls.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPreviewGallery((prev) =>
                                            prev
                                                ? {
                                                      ...prev,
                                                      index:
                                                          (prev.index - 1 + prev.urls.length) %
                                                          prev.urls.length,
                                                  }
                                                : null
                                        )
                                    }
                                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-slate-900/75 p-2 text-white hover:bg-slate-900 cursor-pointer"
                                    title="Gambar sebelumnya"
                                >
                                    <ChevronLeft className="h-5 w-5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setPreviewGallery((prev) =>
                                            prev
                                                ? {
                                                      ...prev,
                                                      index: (prev.index + 1) % prev.urls.length,
                                                  }
                                                : null
                                        )
                                    }
                                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-slate-900/75 p-2 text-white hover:bg-slate-900 cursor-pointer"
                                    title="Gambar berikutnya"
                                >
                                    <ChevronRight className="h-5 w-5" />
                                </button>
                                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 rounded-full bg-slate-900/75 px-3 py-1 text-xs font-bold text-white">
                                    {previewGallery.index + 1} / {previewGallery.urls.length}
                                </div>
                            </>
                        )}

                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={previewGallery.urls[previewGallery.index]}
                            alt={`Screenshot ${previewGallery.index + 1}`}
                            className="max-h-[85vh] w-auto rounded-xl object-contain"
                        />
                    </div>
                </div>
            )}

            {/* Modal Konfirmasi Hapus */}
            {deleteTarget && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !deleting) {
                            setDeleteTarget(null);
                        }
                    }}
                >
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                                <AlertCircle className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Hapus Laporan Eror?
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                    Laporan dari{" "}
                                    <strong>
                                        {deleteTarget.user?.call_name ||
                                            deleteTarget.user?.name ||
                                            "pelapor"}
                                    </strong>{" "}
                                    pada modul <strong>{deleteTarget.module_name}</strong> akan
                                    dihapus permanen.
                                </p>
                            </div>
                        </div>
                        <div className="mt-6 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setDeleteTarget(null)}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleConfirmDelete}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition disabled:opacity-60 cursor-pointer"
                            >
                                {deleting ? "Menghapus..." : "Ya, Hapus"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
