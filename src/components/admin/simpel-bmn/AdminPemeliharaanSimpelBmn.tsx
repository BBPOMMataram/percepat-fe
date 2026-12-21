"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import api from "@/utils/api";
import PaginationBar from "@/components/common/PaginationBar";
import { Eye, Search, Trash2, X } from "lucide-react";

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

export default function AdminPemeliharaanSimpelBmn() {
    const searchParams = useSearchParams();
    const initialStatus = searchParams.get("status") || "all";

    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [total, setTotal] = useState(0);

    const [status, setStatus] = useState(initialStatus);
    const [month, setMonth] = useState("");
    const [year, setYear] = useState(String(new Date().getFullYear()));
    const [ticketInput, setTicketInput] = useState("");
    const [ticket, setTicket] = useState("");

    const [detail, setDetail] = useState<any | null>(null);
    const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

    const notify = (ok: boolean, text: string) => {
        setFlash({ ok, text });
        setTimeout(() => setFlash(null), 4000);
    };

    const fetchList = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`${SIMPEL_URL}/api/admin/pemeliharaan`, {
                params: {
                    page,
                    per_page: perPage,
                    status,
                    ...(ticket ? { ticket } : {}),
                    ...(month ? { month, year } : {}),
                },
            });
            setItems(Array.isArray(res.data?.data) ? res.data.data : []);
            setTotal(Number(res.data?.total || 0));
        } catch (err: any) {
            notify(false, err?.response?.data?.message || "Gagal memuat data pemeliharaan.");
        } finally {
            setLoading(false);
        }
    }, [page, perPage, status, ticket, month, year]);

    useEffect(() => {
        fetchList();
    }, [fetchList]);

    const handleDelete = async (item: any) => {
        if (!window.confirm(`Hapus pengajuan pemeliharaan #${item.code}?`)) return;
        try {
            const res = await api.delete(`${SIMPEL_URL}/api/admin/pemeliharaan/${item.id}`);
            notify(true, res.data?.message || "Pengajuan berhasil dihapus.");
            fetchList();
        } catch (err: any) {
            notify(false, err?.response?.data?.message || "Gagal menghapus pengajuan.");
        }
    };

    return (
        <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 px-6 py-4">
                <h2 className="text-lg font-extrabold text-slate-900 uppercase">
                    Data Pengajuan Pemeliharaan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                    Pantau seluruh tiket pengajuan pemeliharaan BMN &amp; Non-BMN beserta riwayat disposisinya.
                </p>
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
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        setPage(1);
                        setTicket(ticketInput.trim());
                    }}
                    className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2"
                >
                    <select
                        value={status}
                        onChange={(e) => {
                            setStatus(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                        <option value="all">Semua Status</option>
                        <option value="open">Open (Proses)</option>
                        <option value="closed">Closed (Selesai)</option>
                    </select>

                    <select
                        value={month}
                        onChange={(e) => {
                            setMonth(e.target.value);
                            setPage(1);
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                        <option value="">Semua Bulan</option>
                        {MONTHS.map((m) => (
                            <option key={m.id} value={m.id}>
                                {m.name}
                            </option>
                        ))}
                    </select>

                    {month && (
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
                    )}

                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={ticketInput}
                            onChange={(e) => setTicketInput(e.target.value)}
                            placeholder="Cari kode tiket atau nama pelapor..."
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

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs min-w-[880px]">
                        <thead>
                            <tr className="bg-slate-100 text-slate-600 uppercase text-[11px] font-bold border-b-2 border-teal-400">
                                <th className="px-3 py-3 text-center">No</th>
                                <th className="px-3 py-3">Kode Tiket</th>
                                <th className="px-3 py-3">Pelapor</th>
                                <th className="px-3 py-3">Tipe</th>
                                <th className="px-3 py-3">Aset / Keluhan</th>
                                <th className="px-3 py-3">Petugas</th>
                                <th className="px-3 py-3">Tanggal</th>
                                <th className="px-3 py-3 text-center">Status</th>
                                <th className="px-3 py-3 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                                        Memuat data pemeliharaan...
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="px-4 py-10 text-center text-slate-400 italic">
                                        Tidak ada data pemeliharaan.
                                    </td>
                                </tr>
                            ) : (
                                items.map((item, idx) => {
                                    const bmn = item.barang_new_pemeliharaan || [];
                                    const nonBmn = item.barang_new_pemeliharaan_non_bmn || [];
                                    const firstAsset =
                                        bmn[0]?.barang?.nama || nonBmn[0]?.nama_barang || "-";
                                    const firstKeluhan =
                                        bmn[0]?.keluhan || nonBmn[0]?.keluhan || "";
                                    const totalAssets = bmn.length + nonBmn.length;

                                    return (
                                        <tr key={item.id} className="odd:bg-slate-50/60 hover:bg-slate-100/80">
                                            <td className="px-3 py-2.5 text-center text-slate-500">
                                                {(page - 1) * perPage + idx + 1}
                                            </td>
                                            <td className="px-3 py-2.5 font-mono font-bold text-[#005baa]">
                                                #{item.code}
                                            </td>
                                            <td className="px-3 py-2.5 font-semibold text-slate-800">
                                                {item.pelapor?.name || "-"}
                                            </td>
                                            <td className="px-3 py-2.5 uppercase text-[11px] font-bold text-slate-600">
                                                {item.tipe || "BMN"}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <div className="font-semibold text-slate-900">
                                                    {firstAsset}
                                                    {totalAssets > 1 && (
                                                        <span className="ml-1 text-[10px] text-slate-500">
                                                            (+{totalAssets - 1})
                                                        </span>
                                                    )}
                                                </div>
                                                {firstKeluhan && (
                                                    <div className="text-[11px] text-slate-500 line-clamp-1">
                                                        {firstKeluhan}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5 text-slate-600">
                                                {item.petugas?.name || (
                                                    <span className="text-rose-500 italic">Belum ditentukan</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5 whitespace-nowrap text-slate-500">
                                                {item.created_at
                                                    ? new Date(item.created_at).toLocaleDateString("id-ID", {
                                                          day: "2-digit",
                                                          month: "short",
                                                          year: "numeric",
                                                      })
                                                    : "-"}
                                            </td>
                                            <td className="px-3 py-2.5 text-center">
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
                                            <td className="px-3 py-2.5">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDetail(item)}
                                                        title="Lihat Detail & Disposisi"
                                                        className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50 cursor-pointer"
                                                    >
                                                        <Eye className="h-4 w-4" />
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
                    itemLabel="pemeliharaan"
                />
            </div>

            {/* Modal Detail Tiket & Riwayat Disposisi */}
            {detail && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div>
                                <h3 className="text-sm font-extrabold text-slate-900">
                                    Detail Tiket #{detail.code}
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Pelapor: {detail.pelapor?.name || "-"} • Status:{" "}
                                    <span className="uppercase font-bold">{detail.status}</span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetail(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div>
                            <h4 className="font-bold text-slate-700 uppercase text-[11px] mb-2">
                                Daftar Aset &amp; Keluhan
                            </h4>
                            <div className="space-y-2">
                                {(detail.barang_new_pemeliharaan || []).map((b: any) => (
                                    <div key={b.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                        <div className="font-bold text-slate-900">
                                            {b.barang?.nama || "-"} ({b.barang?.kode || "-"} / NUP {b.barang?.nup ?? "-"})
                                        </div>
                                        <div className="text-slate-600 mt-0.5">Keluhan: {b.keluhan || "-"}</div>
                                        {b.lokasi && <div className="text-slate-400 mt-0.5">Lokasi: {b.lokasi}</div>}
                                    </div>
                                ))}
                                {(detail.barang_new_pemeliharaan_non_bmn || []).map((nb: any) => (
                                    <div key={nb.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                        <div className="font-bold text-slate-900">{nb.nama_barang || "-"} (Non-BMN)</div>
                                        <div className="text-slate-600 mt-0.5">Keluhan: {nb.keluhan || "-"}</div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div>
                            <h4 className="font-bold text-slate-700 uppercase text-[11px] mb-2">
                                Riwayat Disposisi
                            </h4>
                            <div className="space-y-2">
                                {(detail.disposisi_new_pemeliharaan || []).map((d: any, i: number) => (
                                    <div
                                        key={d.id || i}
                                        className="rounded-xl border border-slate-200 p-3 flex flex-col gap-0.5"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-slate-800">
                                                {d.from_user?.name || "-"} → {d.to_user?.name || "Selesai"}
                                            </span>
                                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                                                {d.status}
                                            </span>
                                        </div>
                                        {d.note && <p className="text-slate-600">Catatan: {d.note}</p>}
                                        <p className="text-[10px] text-slate-400">
                                            {d.created_at ? new Date(d.created_at).toLocaleString("id-ID") : ""}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
