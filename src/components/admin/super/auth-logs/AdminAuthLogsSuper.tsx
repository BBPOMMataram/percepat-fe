"use client";

import { useCallback, useEffect, useState } from "react";
import {
    Activity,
    AlertTriangle,
    CheckCircle2,
    FileDown,
    LogIn,
    LogOut,
    Monitor,
    RefreshCw,
    RotateCcw,
    Search,
    ShieldAlert,
} from "lucide-react";
import api from "@/utils/axios";
import PaginationBar from "@/components/common/PaginationBar";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

type AuthEventType = "login_success" | "login_failed" | "logout";

interface AuthLogItem {
    id: number;
    user_id: string | null;
    user_name: string | null;
    email: string | null;
    event: AuthEventType | string;
    status_message: string | null;
    ip_address: string | null;
    user_agent: string | null;
    created_at: string;
    user?: {
        id: string;
        name: string;
        email?: string | null;
        role?: { level?: string | null } | null;
    } | null;
}

interface AuthLogSummary {
    total: number;
    login_success: number;
    login_failed: number;
    logout: number;
    today_total: number;
}

const EVENT_META: Record<
    string,
    { label: string; badgeClass: string; icon: typeof LogIn }
> = {
    login_success: {
        label: "Login Sukses",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        icon: CheckCircle2,
    },
    login_failed: {
        label: "Login Gagal",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        icon: ShieldAlert,
    },
    logout: {
        label: "Logout",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        icon: LogOut,
    },
};

function formatDateTime(iso: string): string {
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

function summarizeUserAgent(ua?: string | null): string {
    if (!ua) return "-";
    const s = ua.toLowerCase();

    let browser = "Browser";
    if (s.includes("edg/")) browser = "Edge";
    else if (s.includes("opr/") || s.includes("opera")) browser = "Opera";
    else if (s.includes("chrome/") && !s.includes("edg/")) browser = "Chrome";
    else if (s.includes("firefox/")) browser = "Firefox";
    else if (s.includes("safari/") && !s.includes("chrome/")) browser = "Safari";
    else if (s.includes("postman")) browser = "Postman";
    else if (s.includes("curl")) browser = "cURL";

    let os = "";
    if (s.includes("windows")) os = "Windows";
    else if (s.includes("android")) os = "Android";
    else if (s.includes("iphone") || s.includes("ipad")) os = "iOS";
    else if (s.includes("mac os") || s.includes("macintosh")) os = "macOS";
    else if (s.includes("linux")) os = "Linux";

    return os ? `${browser} • ${os}` : browser;
}

export default function AdminAuthLogsSuper() {
    const authUrl = process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000";

    const [logs, setLogs] = useState<AuthLogItem[]>([]);
    const [summary, setSummary] = useState<AuthLogSummary>({
        total: 0,
        login_success: 0,
        login_failed: 0,
        logout: 0,
        today_total: 0,
    });
    const [tableMissing, setTableMissing] = useState(false);

    const [isLoading, setIsLoading] = useState(true);
    const [isExportingPdf, setIsExportingPdf] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const [eventFilter, setEventFilter] = useState<string>("all");
    const [searchInput, setSearchInput] = useState<string>("");
    const [debouncedSearch, setDebouncedSearch] = useState<string>("");
    const [dateFrom, setDateFrom] = useState<string>("");
    const [dateTo, setDateTo] = useState<string>("");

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

    const fetchLogs = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage(null);
        try {
            const res = await api.get(`${authUrl}/api/super/auth-logs`, {
                params: {
                    page: currentPage,
                    per_page: perPage,
                    ...(eventFilter !== "all" ? { event: eventFilter } : {}),
                    ...(debouncedSearch ? { search: debouncedSearch } : {}),
                    ...(dateFrom ? { date_from: dateFrom } : {}),
                    ...(dateTo ? { date_to: dateTo } : {}),
                },
            });

            const payload = res.data || {};
            setLogs(Array.isArray(payload.data) ? payload.data : []);
            setTotalItems(Number(payload.total || 0));
            setTableMissing(Boolean(payload.table_missing));
            if (payload.summary) {
                setSummary(payload.summary);
            }
        } catch (err: any) {
            console.error("Gagal memuat log auth:", err);
            setErrorMessage(
                err?.response?.data?.message || "Gagal memuat data log autentikasi dari server."
            );
        } finally {
            setIsLoading(false);
        }
    }, [authUrl, currentPage, perPage, eventFilter, debouncedSearch, dateFrom, dateTo]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    const handleSelectEvent = (ev: string) => {
        setEventFilter(ev);
        setCurrentPage(1);
    };

    const handleResetFilters = () => {
        setEventFilter("all");
        setSearchInput("");
        setDebouncedSearch("");
        setDateFrom("");
        setDateTo("");
        setCurrentPage(1);
    };

    const hasActiveFilter =
        eventFilter !== "all" || Boolean(debouncedSearch) || Boolean(dateFrom) || Boolean(dateTo);

    const handleExportPdf = async () => {
        if (isExportingPdf || tableMissing) return;
        setIsExportingPdf(true);
        setErrorMessage(null);
        try {
            const res = await api.get(`${authUrl}/api/super/auth-logs`, {
                params: {
                    export: 1,
                    ...(eventFilter !== "all" ? { event: eventFilter } : {}),
                    ...(debouncedSearch ? { search: debouncedSearch } : {}),
                    ...(dateFrom ? { date_from: dateFrom } : {}),
                    ...(dateTo ? { date_to: dateTo } : {}),
                },
            });

            const rows: AuthLogItem[] = Array.isArray(res.data?.data) ? res.data.data : [];
            if (rows.length === 0) {
                setErrorMessage("Tidak ada data log autentikasi untuk diekspor ke PDF.");
                return;
            }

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
            doc.text("LAPORAN LOG AKTIVITAS AUTENTIKASI (LOG AUTH)", 14, 15);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(71, 85, 105);
            doc.text("Balai Besar POM di Mataram — Portal SI MANDALIKA", 14, 20.5);
            doc.text(`Dicetak: ${nowLabel}`, pageWidth - 14, 15, { align: "right" });

            // Ringkasan filter & jumlah
            const eventLabel =
                eventFilter === "all"
                    ? "Semua Aktivitas"
                    : EVENT_META[eventFilter]?.label || eventFilter;
            const dateRangeLabel =
                dateFrom || dateTo
                    ? `${dateFrom || "..."} s/d ${dateTo || "..."}`
                    : "Semua Tanggal";
            const filterText = [
                `Aktivitas: ${eventLabel}`,
                `Periode: ${dateRangeLabel}`,
                ...(debouncedSearch ? [`Pencarian: "${debouncedSearch}"`] : []),
            ].join("  |  ");

            const countSuccess = rows.filter((r) => r.event === "login_success").length;
            const countFailed = rows.filter((r) => r.event === "login_failed").length;
            const countLogout = rows.filter((r) => r.event === "logout").length;

            doc.setFontSize(8.5);
            doc.setTextColor(51, 65, 85);
            doc.text(filterText, 14, 26.5);
            doc.text(
                `Total: ${rows.length} log   •   Login Sukses: ${countSuccess}   •   Login Gagal: ${countFailed}   •   Logout: ${countLogout}`,
                14,
                31.5
            );

            const body = rows.map((item, idx) => {
                const name = item.user?.name || item.user_name || "Akun Tidak Dikenal";
                const role = item.user?.role?.level ? ` (${item.user.role.level.toUpperCase()})` : "";
                const email = item.email || item.user?.email || "-";
                const evLabel = EVENT_META[item.event]?.label || item.event;
                return [
                    String(idx + 1),
                    formatDateTime(item.created_at),
                    `${name}${role}`,
                    email,
                    evLabel,
                    item.status_message || "-",
                    item.ip_address || "-",
                    summarizeUserAgent(item.user_agent),
                ];
            });

            autoTable(doc, {
                startY: 35,
                head: [[
                    "No",
                    "Waktu",
                    "Pengguna",
                    "Email",
                    "Aktivitas",
                    "Keterangan",
                    "IP Address",
                    "Perangkat",
                ]],
                body,
                styles: {
                    font: "helvetica",
                    fontSize: 8,
                    cellPadding: 2.2,
                    textColor: [30, 41, 59],
                    overflow: "linebreak",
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
                    1: { cellWidth: 32 },
                    2: { cellWidth: 44 },
                    3: { cellWidth: 44 },
                    4: { cellWidth: 24, fontStyle: "bold" },
                    5: { cellWidth: 50 },
                    6: { cellWidth: 28 },
                    7: { cellWidth: 37 },
                },
                didParseCell: (hookData) => {
                    if (hookData.section === "body" && hookData.column.index === 4) {
                        const raw = String(hookData.cell.raw || "");
                        if (raw === "Login Sukses") {
                            hookData.cell.styles.textColor = [4, 120, 87];
                        } else if (raw === "Login Gagal") {
                            hookData.cell.styles.textColor = [190, 18, 60];
                        } else {
                            hookData.cell.styles.textColor = [71, 85, 105];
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
            doc.save(`log-auth-simandalika-${fileDate}.pdf`);
        } catch (err: any) {
            console.error("Gagal export PDF log auth:", err);
            setErrorMessage(
                err?.response?.data?.message || "Gagal mengekspor PDF log autentikasi."
            );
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
                        Log Aktivitas Autentikasi (Log Auth)
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Pantau riwayat login sukses, percobaan login gagal, dan logout akun SI MANDALIKA.
                    </p>
                </div>
                <div className="flex items-center gap-3">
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
                        onClick={fetchLogs}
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
                        <p className="font-bold">Tabel `auth_logs` belum tersedia di database Auth-BPOM.</p>
                        <p className="mt-0.5 text-amber-800">
                            Jalankan <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono">php artisan migrate</code> di server Auth-BPOM agar pencatatan log login sukses, gagal, dan logout mulai aktif.
                        </p>
                    </div>
                </div>
            )}

            {/* 4 Summary Cards (Klik untuk filter cepat) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                    type="button"
                    onClick={() => handleSelectEvent("all")}
                    className={`text-left rounded-2xl bg-white p-4 border transition cursor-pointer shadow-xs ${
                        eventFilter === "all"
                            ? "border-[#005baa] ring-2 ring-blue-100"
                            : "border-slate-200/80 hover:border-slate-300"
                    }`}
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>Total Log</span>
                        <Activity className="h-4 w-4 text-[#005baa]" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-slate-900">
                        {summary.total.toLocaleString("id-ID")}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                        {summary.today_total.toLocaleString("id-ID")} aktivitas hari ini
                    </p>
                </button>

                <button
                    type="button"
                    onClick={() => handleSelectEvent("login_success")}
                    className={`text-left rounded-2xl bg-white p-4 border transition cursor-pointer shadow-xs ${
                        eventFilter === "login_success"
                            ? "border-emerald-500 ring-2 ring-emerald-100"
                            : "border-slate-200/80 hover:border-slate-300"
                    }`}
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
                        <span>Login Sukses</span>
                        <LogIn className="h-4 w-4 text-emerald-600" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-emerald-700">
                        {summary.login_success.toLocaleString("id-ID")}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">Autentikasi berhasil</p>
                </button>

                <button
                    type="button"
                    onClick={() => handleSelectEvent("login_failed")}
                    className={`text-left rounded-2xl bg-white p-4 border transition cursor-pointer shadow-xs ${
                        eventFilter === "login_failed"
                            ? "border-rose-500 ring-2 ring-rose-100"
                            : "border-slate-200/80 hover:border-slate-300"
                    }`}
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-rose-600">
                        <span>Login Gagal</span>
                        <ShieldAlert className="h-4 w-4 text-rose-600" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-rose-600">
                        {summary.login_failed.toLocaleString("id-ID")}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">Password salah / akun nonaktif</p>
                </button>

                <button
                    type="button"
                    onClick={() => handleSelectEvent("logout")}
                    className={`text-left rounded-2xl bg-white p-4 border transition cursor-pointer shadow-xs ${
                        eventFilter === "logout"
                            ? "border-slate-600 ring-2 ring-slate-200"
                            : "border-slate-200/80 hover:border-slate-300"
                    }`}
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                        <span>Logout</span>
                        <LogOut className="h-4 w-4 text-slate-500" />
                    </div>
                    <div className="mt-2 text-2xl font-extrabold text-slate-800">
                        {summary.logout.toLocaleString("id-ID")}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">Keluar dari sesi</p>
                </button>
            </div>

            {/* Filter & Table Card */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
                {/* Filter Toolbar */}
                <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center gap-3">
                    <div className="relative flex-1">
                        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Cari nama user, email, alamat IP, atau keterangan..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#005baa] focus:outline-none transition"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={eventFilter}
                            onChange={(e) => handleSelectEvent(e.target.value)}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 focus:bg-white focus:border-[#005baa] focus:outline-none cursor-pointer"
                        >
                            <option value="all">Semua Aktivitas</option>
                            <option value="login_success">Login Sukses</option>
                            <option value="login_failed">Login Gagal</option>
                            <option value="logout">Logout</option>
                        </select>

                        <input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => {
                                setDateFrom(e.target.value);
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

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                        <thead>
                            <tr className="bg-slate-50/90 text-slate-500 text-[11px] uppercase tracking-wider font-bold border-b border-slate-200/80">
                                <th className="px-5 py-3.5">Waktu</th>
                                <th className="px-5 py-3.5">Pengguna / Email</th>
                                <th className="px-5 py-3.5">Aktivitas</th>
                                <th className="px-5 py-3.5">Keterangan</th>
                                <th className="px-5 py-3.5">IP &amp; Perangkat</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={5} className="px-5 py-12 text-center text-slate-400">
                                        Memuat data log autentikasi...
                                    </td>
                                </tr>
                            ) : logs.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-5 py-12 text-center text-slate-400 italic">
                                        {hasActiveFilter
                                            ? "Tidak ada log autentikasi yang sesuai filter."
                                            : "Belum ada data log autentikasi tercatat."}
                                    </td>
                                </tr>
                            ) : (
                                logs.map((item) => {
                                    const meta = EVENT_META[item.event] || {
                                        label: item.event,
                                        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
                                        icon: Activity,
                                    };
                                    const BadgeIcon = meta.icon;
                                    const displayName = item.user?.name || item.user_name;
                                    const displayEmail = item.email || item.user?.email || "-";
                                    const roleLevel = item.user?.role?.level;

                                    return (
                                        <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-5 py-3.5 whitespace-nowrap font-medium text-slate-600">
                                                {formatDateTime(item.created_at)}
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className={`font-bold ${
                                                            displayName ? "text-slate-900" : "text-slate-400 italic"
                                                        }`}
                                                    >
                                                        {displayName || "Akun Tidak Dikenal"}
                                                    </span>
                                                    {roleLevel && (
                                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-500">
                                                            {roleLevel}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-slate-500 mt-0.5">{displayEmail}</div>
                                            </td>
                                            <td className="px-5 py-3.5 whitespace-nowrap">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${meta.badgeClass}`}
                                                >
                                                    <BadgeIcon className="h-3.5 w-3.5" />
                                                    {meta.label}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5 text-slate-600 max-w-xs">
                                                {item.status_message || "-"}
                                            </td>
                                            <td className="px-5 py-3.5">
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
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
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
                    itemLabel="log auth"
                />
            </div>
        </div>
    );
}
