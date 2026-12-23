"use client";

import { useCallback, useEffect, useState } from "react";
import {
    Activity,
    AlertTriangle,
    BarChart3,
    Clock,
    ExternalLink,
    FileDown,
    Globe,
    Monitor,
    RefreshCw,
    RotateCcw,
    Search,
    TrendingUp,
    Users,
} from "lucide-react";
import api from "@/utils/axios";
import PaginationBar from "@/components/common/PaginationBar";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

interface ModuleVisitItem {
    id: number;
    user_id: string | null;
    user_name: string | null;
    user_email: string | null;
    fungsi_name: string | null;
    site_id: number | null;
    module_key: string;
    module_name: string;
    entry_path: string;
    last_path: string | null;
    access_type: "internal" | "external" | string;
    entered_at: string;
    left_at: string | null;
    duration_seconds: number | null;
    ip_address: string | null;
    user_agent: string | null;
}

interface ModuleRankItem {
    module_key: string;
    module_name: string;
    visits_count: number;
    unique_users: number;
    avg_duration_seconds: number;
    last_visited_at: string | null;
}

interface ActivitySummary {
    total_visits: number;
    unique_users: number;
    avg_duration_seconds: number;
    today_visits: number;
    top_module: ModuleRankItem | null;
}

interface ModuleOption {
    module_key: string;
    module_name: string;
}

function formatDateTime(iso?: string | null): string {
    if (!iso) return "-";
    try {
        return new Date(iso).toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
        });
    } catch {
        return iso;
    }
}

function formatDuration(seconds?: number | null): string {
    if (seconds === null || seconds === undefined || seconds < 0) return "-";
    const s = Math.floor(seconds);
    if (s < 60) return `${s}d`;
    const mins = Math.floor(s / 60);
    const remSec = s % 60;
    if (mins < 60) return remSec > 0 ? `${mins}m ${remSec}d` : `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remMin = mins % 60;
    return remMin > 0 ? `${hrs}j ${remMin}m` : `${hrs}j`;
}

function summarizeUserAgent(ua?: string | null): string {
    if (!ua) return "-";
    const s = ua.toLowerCase();

    let browser = "Browser";
    if (s.includes("edg/")) browser = "Edge";
    else if (s.includes("opr/") || s.includes("opera")) browser = "Opera";
    else if (s.includes("chrome/") && !s.includes("edg/")) browser = "Chrome";
    else if (s.includes("firefox/")) browser = "Firefox";
    else if (s.includes("safari/") && !s.includes("chrome/")) browser = "Safari";

    let os = "";
    if (s.includes("windows")) os = "Windows";
    else if (s.includes("android")) os = "Android";
    else if (s.includes("iphone") || s.includes("ipad")) os = "iOS";
    else if (s.includes("mac os") || s.includes("macintosh")) os = "macOS";
    else if (s.includes("linux")) os = "Linux";

    return os ? `${browser} • ${os}` : browser;
}

function toIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

export default function AdminActivitySuper() {
    const authUrl = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000";

    const [logs, setLogs] = useState<ModuleVisitItem[]>([]);
    const [byModule, setByModule] = useState<ModuleRankItem[]>([]);
    const [moduleOptions, setModuleOptions] = useState<ModuleOption[]>([]);
    const [summary, setSummary] = useState<ActivitySummary>({
        total_visits: 0,
        unique_users: 0,
        avg_duration_seconds: 0,
        today_visits: 0,
        top_module: null,
    });
    const [tableMissing, setTableMissing] = useState(false);

    const [isLoading, setIsLoading] = useState(true);
    const [isExportingPdf, setIsExportingPdf] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const [moduleFilter, setModuleFilter] = useState<string>("all");
    const [accessTypeFilter, setAccessTypeFilter] = useState<string>("all");
    const [searchInput, setSearchInput] = useState<string>("");
    const [debouncedSearch, setDebouncedSearch] = useState<string>("");
    const [dateFrom, setDateFrom] = useState<string>("");
    const [dateTo, setDateTo] = useState<string>("");
    const [activePreset, setActivePreset] = useState<string>("all");

    const [currentPage, setCurrentPage] = useState<number>(1);
    const [perPage, setPerPage] = useState<number>(15);
    const [totalItems, setTotalItems] = useState<number>(0);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchInput.trim());
            setCurrentPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchInput]);

    const fetchActivity = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage(null);
        try {
            const res = await api.get(`${authUrl}/api/super/activity-logs`, {
                params: {
                    page: currentPage,
                    per_page: perPage,
                    ...(moduleFilter !== "all" ? { module: moduleFilter } : {}),
                    ...(accessTypeFilter !== "all" ? { access_type: accessTypeFilter } : {}),
                    ...(debouncedSearch ? { search: debouncedSearch } : {}),
                    ...(dateFrom ? { date_from: dateFrom } : {}),
                    ...(dateTo ? { date_to: dateTo } : {}),
                },
            });

            const payload = res.data || {};
            setLogs(Array.isArray(payload.data) ? payload.data : []);
            setByModule(Array.isArray(payload.by_module) ? payload.by_module : []);
            if (Array.isArray(payload.modules)) {
                setModuleOptions(payload.modules);
            }
            setTotalItems(Number(payload.total || 0));
            setTableMissing(Boolean(payload.table_missing));
            if (payload.summary) {
                setSummary(payload.summary);
            }
        } catch (err: any) {
            console.error("Gagal memuat aktivitas kunjungan:", err);
            setErrorMessage(
                err?.response?.data?.message || "Gagal memuat data aktivitas & kunjungan modul."
            );
        } finally {
            setIsLoading(false);
        }
    }, [authUrl, currentPage, perPage, moduleFilter, accessTypeFilter, debouncedSearch, dateFrom, dateTo]);

    useEffect(() => {
        fetchActivity();
    }, [fetchActivity]);

    const applyDatePreset = (preset: "today" | "7d" | "30d" | "all") => {
        setActivePreset(preset);
        setCurrentPage(1);
        const now = new Date();
        if (preset === "all") {
            setDateFrom("");
            setDateTo("");
        } else if (preset === "today") {
            const iso = toIsoDate(now);
            setDateFrom(iso);
            setDateTo(iso);
        } else if (preset === "7d") {
            const start = new Date(now);
            start.setDate(start.getDate() - 6);
            setDateFrom(toIsoDate(start));
            setDateTo(toIsoDate(now));
        } else if (preset === "30d") {
            const start = new Date(now);
            start.setDate(start.getDate() - 29);
            setDateFrom(toIsoDate(start));
            setDateTo(toIsoDate(now));
        }
    };

    const handleResetFilters = () => {
        setModuleFilter("all");
        setAccessTypeFilter("all");
        setSearchInput("");
        setDebouncedSearch("");
        setDateFrom("");
        setDateTo("");
        setActivePreset("all");
        setCurrentPage(1);
    };

    const hasActiveFilter =
        moduleFilter !== "all" ||
        accessTypeFilter !== "all" ||
        Boolean(debouncedSearch) ||
        Boolean(dateFrom) ||
        Boolean(dateTo);

    const maxModuleVisits = byModule.reduce((m, item) => Math.max(m, item.visits_count), 1);

    const handleExportPdf = async () => {
        if (isExportingPdf || tableMissing) return;
        setIsExportingPdf(true);
        setErrorMessage(null);
        try {
            const res = await api.get(`${authUrl}/api/super/activity-logs`, {
                params: {
                    export: 1,
                    ...(moduleFilter !== "all" ? { module: moduleFilter } : {}),
                    ...(accessTypeFilter !== "all" ? { access_type: accessTypeFilter } : {}),
                    ...(debouncedSearch ? { search: debouncedSearch } : {}),
                    ...(dateFrom ? { date_from: dateFrom } : {}),
                    ...(dateTo ? { date_to: dateTo } : {}),
                },
            });

            const rows: ModuleVisitItem[] = Array.isArray(res.data?.data) ? res.data.data : [];
            if (rows.length === 0) {
                setErrorMessage("Tidak ada data aktivitas kunjungan untuk diekspor ke PDF.");
                return;
            }

            const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
            const pageWidth = doc.internal.pageSize.getWidth();
            const nowLabel = new Date().toLocaleString("id-ID", {
                day: "2-digit",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });

            doc.setFont("helvetica", "bold");
            doc.setFontSize(13);
            doc.setTextColor(15, 23, 42);
            doc.text("LAPORAN AKTIVITAS & KUNJUNGAN MODUL APLIKASI", 14, 15);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(71, 85, 105);
            doc.text("Balai Besar POM di Mataram — Portal SI MANDALIKA", 14, 20.5);
            doc.text(`Dicetak: ${nowLabel}`, pageWidth - 14, 15, { align: "right" });

            const dateRangeLabel =
                dateFrom || dateTo ? `${dateFrom || "..."} s/d ${dateTo || "..."}` : "Semua Tanggal";
            const modLabel =
                moduleFilter === "all"
                    ? "Semua Modul"
                    : moduleOptions.find((m) => m.module_key === moduleFilter)?.module_name || moduleFilter;

            doc.setFontSize(8.5);
            doc.setTextColor(51, 65, 85);
            doc.text(`Modul: ${modLabel}  |  Periode: ${dateRangeLabel}`, 14, 26.5);
            doc.text(
                `Total Kunjungan: ${summary.total_visits}   •   Pengguna Unik: ${summary.unique_users}   •   Rata-rata Durasi: ${formatDuration(summary.avg_duration_seconds)}`,
                14,
                31.5
            );

            const body = rows.map((item, idx) => [
                String(idx + 1),
                `${item.user_name || "Guest"}${item.fungsi_name ? `\n${item.fungsi_name}` : ""}`,
                `${item.module_name}\n(${item.access_type === "external" ? "Eksternal" : "Internal"})`,
                item.last_path && item.last_path !== item.entry_path
                    ? `${item.entry_path}\n→ ${item.last_path}`
                    : item.entry_path,
                formatDateTime(item.entered_at),
                item.left_at ? formatDateTime(item.left_at) : "-",
                formatDuration(item.duration_seconds),
                `${item.ip_address || "-"}\n${summarizeUserAgent(item.user_agent)}`,
            ]);

            autoTable(doc, {
                startY: 35,
                head: [[
                    "No",
                    "Pengguna",
                    "Aplikasi / Modul",
                    "Halaman",
                    "Waktu Masuk",
                    "Waktu Keluar",
                    "Durasi",
                    "IP & Perangkat",
                ]],
                body,
                styles: {
                    font: "helvetica",
                    fontSize: 7.8,
                    cellPadding: 2.1,
                    textColor: [30, 41, 59],
                    overflow: "linebreak",
                },
                headStyles: {
                    fillColor: [0, 91, 170],
                    textColor: [255, 255, 255],
                    fontStyle: "bold",
                    fontSize: 8,
                },
                alternateRowStyles: { fillColor: [248, 250, 252] },
                columnStyles: {
                    0: { cellWidth: 10, halign: "center" },
                    1: { cellWidth: 44 },
                    2: { cellWidth: 34, fontStyle: "bold" },
                    3: { cellWidth: 50 },
                    4: { cellWidth: 32 },
                    5: { cellWidth: 32 },
                    6: { cellWidth: 20, halign: "center" },
                    7: { cellWidth: 47 },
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
            doc.save(`aktivitas-kunjungan-simandalika-${fileDate}.pdf`);
        } catch (err: any) {
            console.error("Gagal export PDF aktivitas:", err);
            setErrorMessage(err?.response?.data?.message || "Gagal mengekspor PDF aktivitas kunjungan.");
        } finally {
            setIsExportingPdf(false);
        }
    };

    return (
        <div className="space-y-4">
            {/* Header Bar */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-extrabold text-slate-900 uppercase tracking-tight">
                        Aktivitas &amp; Kunjungan Modul
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Pantau aplikasi yang diakses pegawai, jumlah kunjungan per modul, waktu masuk, waktu keluar, dan durasi akses.
                    </p>
                </div>
                <div className="flex items-center gap-2.5">
                    <span className="hidden sm:inline-block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Admin Panel Super Admin
                    </span>
                    <button
                        type="button"
                        onClick={handleExportPdf}
                        disabled={isExportingPdf || isLoading || tableMissing || totalItems === 0}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <FileDown className="h-3.5 w-3.5" />
                        {isExportingPdf ? "Mengekspor..." : "Export PDF"}
                    </button>
                    <button
                        type="button"
                        onClick={fetchActivity}
                        disabled={isLoading}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                        Segarkan
                    </button>
                </div>
            </div>

            {tableMissing && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 flex items-start gap-3 text-xs text-amber-900">
                    <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                        <p className="font-bold">Tabel `module_visit_logs` belum tersedia di database Auth-BPOM.</p>
                        <p className="mt-0.5 text-amber-800">
                            Jalankan <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">php artisan migrate</code> di server Auth-BPOM agar pencatatan kunjungan modul mulai aktif.
                        </p>
                    </div>
                </div>
            )}

            {/* 4 Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>Total Kunjungan</span>
                        <Activity className="h-4 w-4 text-[#005baa]" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-slate-900">
                        {summary.total_visits.toLocaleString("id-ID")}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                        {summary.today_visits.toLocaleString("id-ID")} kunjungan hari ini
                    </p>
                </div>

                <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
                        <span>Pengguna Aktif Unik</span>
                        <Users className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-emerald-700">
                        {summary.unique_users.toLocaleString("id-ID")}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">Akun teridentifikasi pada periode</p>
                </div>

                <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between text-xs font-semibold text-blue-700">
                        <span>Modul Terpopuler</span>
                        <TrendingUp className="h-4 w-4 text-[#005baa]" />
                    </div>
                    <div className="mt-2 text-base font-extrabold text-slate-900 truncate" title={summary.top_module?.module_name || "-"}>
                        {summary.top_module?.module_name || "-"}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                        {summary.top_module
                            ? `${summary.top_module.visits_count.toLocaleString("id-ID")} kunjungan • ${summary.top_module.unique_users} user`
                            : "Belum ada data"}
                    </p>
                </div>

                <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs">
                    <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
                        <span>Rata-rata Durasi</span>
                        <Clock className="h-4 w-4 text-amber-600" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-amber-700">
                        {formatDuration(summary.avg_duration_seconds)}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">Per sesi kunjungan modul internal</p>
                </div>
            </div>

            {/* Rekap Kunjungan per Modul */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-[#005baa]" />
                        <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-tight">
                            Rekap Kunjungan per Modul
                        </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                        {[
                            { key: "today", label: "Hari Ini" },
                            { key: "7d", label: "7 Hari" },
                            { key: "30d", label: "30 Hari" },
                            { key: "all", label: "Semua" },
                        ].map((p) => (
                            <button
                                key={p.key}
                                type="button"
                                onClick={() => applyDatePreset(p.key as any)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                                    activePreset === p.key
                                        ? "bg-[#005baa] text-white"
                                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                }`}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                </div>

                {byModule.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-4 text-center">
                        Belum ada data kunjungan modul pada periode ini.
                    </p>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {byModule.map((mod) => {
                            const pct = Math.max(6, Math.round((mod.visits_count / maxModuleVisits) * 100));
                            const isSelected = moduleFilter === mod.module_key;
                            return (
                                <button
                                    key={mod.module_key}
                                    type="button"
                                    onClick={() => {
                                        setModuleFilter(isSelected ? "all" : mod.module_key);
                                        setCurrentPage(1);
                                    }}
                                    className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                                        isSelected
                                            ? "border-[#005baa] bg-blue-50/60 ring-2 ring-blue-100"
                                            : "border-slate-200/80 bg-slate-50/40 hover:bg-slate-50"
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-bold text-slate-800 truncate">
                                            {mod.module_name}
                                        </span>
                                        <span className="shrink-0 rounded-full bg-blue-100/80 px-2 py-0.5 text-[11px] font-extrabold text-[#005baa]">
                                            {mod.visits_count.toLocaleString("id-ID")}x
                                        </span>
                                    </div>
                                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                                        <div
                                            className="h-full rounded-full bg-[#005baa]"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                    <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                                        <span>{mod.unique_users} user unik</span>
                                        <span>Rata-rata: {formatDuration(mod.avg_duration_seconds)}</span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Filter & Tabel Riwayat Akses Detail */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center gap-3">
                    <div className="relative flex-1">
                        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Cari nama user, email, fungsi, modul, path, atau IP..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#005baa] focus:outline-none transition"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={moduleFilter}
                            onChange={(e) => {
                                setModuleFilter(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:bg-white focus:border-[#005baa] focus:outline-none cursor-pointer"
                        >
                            <option value="all">Semua Modul</option>
                            {moduleOptions.map((m) => (
                                <option key={m.module_key} value={m.module_key}>
                                    {m.module_name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={accessTypeFilter}
                            onChange={(e) => {
                                setAccessTypeFilter(e.target.value);
                                setCurrentPage(1);
                            }}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:bg-white focus:border-[#005baa] focus:outline-none cursor-pointer"
                        >
                            <option value="all">Semua Tipe</option>
                            <option value="internal">Internal</option>
                            <option value="external">Eksternal</option>
                        </select>

                        <input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => {
                                setDateFrom(e.target.value);
                                setActivePreset("custom");
                                setCurrentPage(1);
                            }}
                            title="Dari tanggal"
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-[#005baa] focus:outline-none"
                        />
                        <span className="text-xs text-slate-400">s/d</span>
                        <input
                            type="date"
                            value={dateTo}
                            onChange={(e) => {
                                setDateTo(e.target.value);
                                setActivePreset("custom");
                                setCurrentPage(1);
                            }}
                            title="Sampai tanggal"
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:bg-white focus:border-[#005baa] focus:outline-none"
                        />

                        {hasActiveFilter && (
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Reset
                            </button>
                        )}
                    </div>
                </div>

                {errorMessage && (
                    <div className="mx-5 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                        {errorMessage}
                    </div>
                )}

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs min-w-[960px]">
                        <thead>
                            <tr className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-wider font-bold border-b border-slate-200/80">
                                <th className="px-4 py-3.5">Pengguna</th>
                                <th className="px-4 py-3.5">Aplikasi / Modul</th>
                                <th className="px-4 py-3.5">Halaman Diakses</th>
                                <th className="px-4 py-3.5 whitespace-nowrap">Waktu Masuk</th>
                                <th className="px-4 py-3.5 whitespace-nowrap">Waktu Keluar</th>
                                <th className="px-4 py-3.5 text-center whitespace-nowrap">Durasi</th>
                                <th className="px-4 py-3.5">IP &amp; Perangkat</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                                        Memuat data aktivitas kunjungan...
                                    </td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-5 py-12 text-center text-slate-400 italic">
                                        {hasActiveFilter
                                            ? "Tidak ada aktivitas kunjungan yang sesuai filter."
                                            : "Belum ada data aktivitas kunjungan tercatat."}
                                    </td>
                                </tr>
                            ) : (
                                logs.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors align-top">
                                        <td className="px-4 py-3">
                                            <div className="font-bold text-slate-900">
                                                {item.user_name || "Guest"}
                                            </div>
                                            {item.fungsi_name && (
                                                <div className="text-[11px] text-[#005baa] font-medium">
                                                    {item.fungsi_name}
                                                </div>
                                            )}
                                            {item.user_email && (
                                                <div className="text-[10px] text-slate-400">
                                                    {item.user_email}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <div className="font-bold text-slate-800">{item.module_name}</div>
                                            <span
                                                className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                                    item.access_type === "external"
                                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                                        : "bg-blue-50 text-[#005baa] border-blue-200"
                                                }`}
                                            >
                                                {item.access_type === "external" ? (
                                                    <>
                                                        <ExternalLink className="h-2.5 w-2.5" />
                                                        Eksternal
                                                    </>
                                                ) : (
                                                    <>
                                                        <Globe className="h-2.5 w-2.5" />
                                                        Internal
                                                    </>
                                                )}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 max-w-xs">
                                            <div className="font-mono text-[11px] text-slate-700 break-all">
                                                {item.entry_path}
                                            </div>
                                            {item.last_path && item.last_path !== item.entry_path && (
                                                <div className="mt-0.5 font-mono text-[10px] text-slate-400 break-all">
                                                    → {item.last_path}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                                            {formatDateTime(item.entered_at)}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                                            {item.left_at ? (
                                                formatDateTime(item.left_at)
                                            ) : item.access_type === "external" ? (
                                                <span className="text-slate-400">-</span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                                    Aktif / Belum Keluar
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-center whitespace-nowrap font-mono font-semibold text-slate-800">
                                            {formatDuration(item.duration_seconds)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="font-mono text-[11px] font-semibold text-slate-800">
                                                {item.ip_address || "-"}
                                            </div>
                                            <div
                                                className="inline-flex items-center gap-1 text-[11px] text-slate-500 mt-0.5"
                                                title={item.user_agent || ""}
                                            >
                                                <Monitor className="h-3 w-3 text-slate-400 shrink-0" />
                                                <span>{summarizeUserAgent(item.user_agent)}</span>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <PaginationBar
                    currentPage={currentPage}
                    totalItems={totalItems}
                    perPage={perPage}
                    onPageChange={setCurrentPage}
                    onPerPageChange={(n) => {
                        setPerPage(n);
                        setCurrentPage(1);
                    }}
                    perPageOptions={[10, 15, 25, 50]}
                    itemLabel="kunjungan"
                />
            </div>
        </div>
    );
}
