"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import api from "@/utils/api";
import { RefreshCw, ArrowRight, Wrench, CheckCircle2, AlertOctagon, Calendar, Building2, Package } from "lucide-react";

const SIMPEL_URL = process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN;

interface DashboardStats {
    total_proses_perbaikan: number;
    total_selesai_tl: number;
    total_rusak_berat: number;
    total_perbaikan_tahun_ini: number;
    total_barang: number;
    total_ruangan: number;
    total_bidang: number;
    total_user: number;
}

export default function AdminDashboardSimpelBmn() {
    const [stats, setStats] = useState<DashboardStats>({
        total_proses_perbaikan: 0,
        total_selesai_tl: 0,
        total_rusak_berat: 0,
        total_perbaikan_tahun_ini: 0,
        total_barang: 0,
        total_ruangan: 0,
        total_bidang: 0,
        total_user: 0,
    });
    const [year, setYear] = useState<number>(new Date().getFullYear());
    const [recent, setRecent] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchDashboard = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const res = await api.get(`${SIMPEL_URL}/api/admin/dashboard`);
            const d = res.data || {};
            if (d.stats) setStats(d.stats);
            if (d.year) setYear(d.year);
            setRecent(Array.isArray(d.recent_pemeliharaan) ? d.recent_pemeliharaan : []);
        } catch (err: any) {
            console.error("Gagal memuat dasbor SIMPEL-BMN:", err);
            setError(err?.response?.data?.message || "Gagal memuat data dasbor SIMPEL-BMN.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-extrabold text-slate-900 uppercase tracking-tight">
                        Dasbor Admin SIMPEL-BMN
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Ringkasan pemeliharaan BMN, master aset/ruangan, dan aktivitas tiket terbaru.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        href="/simpel-bmn/pemeliharaan-rutin"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-700 transition"
                    >
                        <span>Pemeliharaan Rutin</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                        type="button"
                        onClick={fetchDashboard}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                        Segarkan
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                    {error}
                </div>
            )}

            {/* 4 Kotak Utama (mengikuti dashboard/timeline-box.blade.php Laravel) */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Link
                        href="/admin/simpel-bmn/pemeliharaan?status=open"
                        className="bg-cyan-200/90 hover:bg-cyan-200 shadow-xs rounded-xl p-4 flex flex-col justify-between transition"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900">Proses Perbaikan</h3>
                            <Wrench className="h-5 w-5 text-cyan-800" />
                        </div>
                        <p className="text-xs text-slate-700 mt-1">
                            Total perbaikan yang sedang ditindak lanjuti (Open)
                        </p>
                        <span className="text-cyan-50 text-xl font-extrabold mt-4 self-end bg-cyan-700 py-1 px-3 rounded-lg tabular-nums">
                            {loading ? "..." : stats.total_proses_perbaikan}
                        </span>
                    </Link>

                    <Link
                        href="/admin/simpel-bmn/pemeliharaan?status=closed"
                        className="bg-emerald-200/90 hover:bg-emerald-200 shadow-xs rounded-xl p-4 flex flex-col justify-between transition"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900">Selesai TL</h3>
                            <CheckCircle2 className="h-5 w-5 text-emerald-800" />
                        </div>
                        <p className="text-xs text-slate-700 mt-1">
                            Total perbaikan yang sudah selesai ditindak lanjuti
                        </p>
                        <span className="text-emerald-50 text-xl font-extrabold mt-4 self-end bg-emerald-700 py-1 px-3 rounded-lg tabular-nums">
                            {loading ? "..." : stats.total_selesai_tl}
                        </span>
                    </Link>

                    <Link
                        href="/admin/simpel-bmn/laporan"
                        className="bg-fuchsia-200/90 hover:bg-fuchsia-200 shadow-xs rounded-xl p-4 flex flex-col justify-between transition"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900">BMN Rusak Berat</h3>
                            <AlertOctagon className="h-5 w-5 text-fuchsia-800" />
                        </div>
                        <p className="text-xs text-slate-700 mt-1">
                            Total barang yang tidak bisa diperbaiki setelah TL
                        </p>
                        <span className="text-fuchsia-50 text-xl font-extrabold mt-4 self-end bg-fuchsia-700 py-1 px-3 rounded-lg tabular-nums">
                            {loading ? "..." : stats.total_rusak_berat}
                        </span>
                    </Link>

                    <Link
                        href="/admin/simpel-bmn/pemeliharaan"
                        className="bg-rose-200/90 hover:bg-rose-200 shadow-xs rounded-xl p-4 flex flex-col justify-between transition"
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900">Perbaikan Tahun Ini</h3>
                            <Calendar className="h-5 w-5 text-rose-800" />
                        </div>
                        <p className="text-xs text-slate-700 mt-1">
                            Total permintaan perbaikan tahun {year}
                        </p>
                        <span className="text-rose-50 text-xl font-extrabold mt-4 self-end bg-rose-700 py-1 px-3 rounded-lg tabular-nums">
                            {loading ? "..." : stats.total_perbaikan_tahun_ini}
                        </span>
                    </Link>
                </div>
            </div>

            {/* Ringkasan Master Data */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link href="/admin/simpel-bmn/barang" className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs hover:border-[#005baa] transition">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>Total Master Barang</span>
                        <Package className="h-4 w-4 text-[#005baa]" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                        {loading ? "..." : stats.total_barang.toLocaleString("id-ID")}
                    </p>
                </Link>
                <Link href="/admin/simpel-bmn/barang" className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs hover:border-[#005baa] transition">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                        <span>Sub-Ruangan Gedung</span>
                        <Building2 className="h-4 w-4 text-teal-600" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                        {loading ? "..." : stats.total_ruangan.toLocaleString("id-ID")}
                    </p>
                </Link>
            </div>

            {/* Tabel 10 Tiket Pemeliharaan Terbaru */}
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-900 uppercase">
                        10 Pengajuan Pemeliharaan Terbaru
                    </h3>
                    <Link
                        href="/admin/simpel-bmn/pemeliharaan"
                        className="text-xs font-bold text-[#005baa] hover:underline"
                    >
                        Lihat Semua →
                    </Link>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs min-w-[760px]">
                        <thead>
                            <tr className="bg-slate-50 text-slate-500 uppercase text-[11px] font-bold border-b border-slate-200/80">
                                <th className="px-4 py-3">Kode Tiket</th>
                                <th className="px-4 py-3">Pelapor</th>
                                <th className="px-4 py-3">Aset / Barang</th>
                                <th className="px-4 py-3">Petugas</th>
                                <th className="px-4 py-3">Tanggal</th>
                                <th className="px-4 py-3 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                                        Memuat data...
                                    </td>
                                </tr>
                            ) : recent.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400 italic">
                                        Belum ada pengajuan pemeliharaan.
                                    </td>
                                </tr>
                            ) : (
                                recent.map((item) => {
                                    const bmnItems = item.barang_new_pemeliharaan || [];
                                    const nonBmnItems = item.barang_new_pemeliharaan_non_bmn || [];
                                    const firstAsset =
                                        bmnItems[0]?.barang?.nama ||
                                        nonBmnItems[0]?.nama_barang ||
                                        "-";
                                    const totalAssets = bmnItems.length + nonBmnItems.length;
                                    return (
                                        <tr key={item.id} className="hover:bg-slate-50">
                                            <td className="px-4 py-3 font-mono font-bold text-[#005baa]">
                                                #{item.code}
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-slate-800">
                                                {item.pelapor?.name || "-"}
                                            </td>
                                            <td className="px-4 py-3 text-slate-700">
                                                <span>{firstAsset}</span>
                                                {totalAssets > 1 && (
                                                    <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                                                        +{totalAssets - 1} lainnya
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">
                                                {item.petugas?.name || (
                                                    <span className="text-rose-500 italic">Belum ditentukan</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                                                {item.created_at
                                                    ? new Date(item.created_at).toLocaleDateString("id-ID", {
                                                          day: "2-digit",
                                                          month: "short",
                                                          year: "numeric",
                                                      })
                                                    : "-"}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span
                                                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                                                        item.status === "closed"
                                                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                            : "bg-amber-50 text-amber-700 border border-amber-200"
                                                    }`}
                                                >
                                                    {item.status || "open"}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
