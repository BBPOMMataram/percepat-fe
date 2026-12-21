"use client";

import { useCallback, useEffect, useState } from "react";
import api from "@/utils/api";
import PaginationBar from "@/components/common/PaginationBar";
import { Search, ShieldCheck } from "lucide-react";

const SIMPEL_URL = process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN;

interface SimpelUserItem {
    id: string;
    name: string;
    email: string;
    is_petugas_special?: boolean | number;
    role?: { id: number; name: string } | null;
    bidang?: { id: number; name: string } | null;
}

export default function AdminUserSimpelBmn() {
    const [items, setItems] = useState<SimpelUserItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [total, setTotal] = useState(0);

    const [searchBy, setSearchBy] = useState<"nama" | "email">("nama");
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [togglingId, setTogglingId] = useState<string | null>(null);
    const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

    const notify = (ok: boolean, text: string) => {
        setFlash({ ok, text });
        setTimeout(() => setFlash(null), 4000);
    };

    const fetchUsers = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`${SIMPEL_URL}/api/admin/users`, {
                params: {
                    page,
                    per_page: perPage,
                    search_by: searchBy,
                    ...(search ? { search } : {}),
                },
            });
            setItems(Array.isArray(res.data?.data) ? res.data.data : []);
            setTotal(Number(res.data?.total || 0));
        } catch (err: any) {
            notify(false, err?.response?.data?.message || "Gagal memuat data pengguna.");
        } finally {
            setLoading(false);
        }
    }, [page, perPage, searchBy, search]);

    useEffect(() => {
        fetchUsers();
    }, [fetchUsers]);

    const handleToggleSpecial = async (u: SimpelUserItem) => {
        setTogglingId(u.id);
        try {
            const res = await api.patch(`${SIMPEL_URL}/api/admin/users/${u.id}/toggle-petugas-special`);
            const updated = res.data?.data;
            if (updated) {
                setItems((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
            }
            notify(true, res.data?.message || "Status Petugas Spesial diperbarui.");
        } catch (err: any) {
            notify(false, err?.response?.data?.message || "Gagal mengubah status petugas spesial.");
        } finally {
            setTogglingId(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 px-6 py-4">
                <h2 className="text-lg font-extrabold text-slate-900 uppercase">
                    Data Pengguna SIMPEL-BMN
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                    Daftar pengguna lokal yang tersinkron di SIMPEL-BMN beserta pengaturan Petugas Spesial.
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
                        setSearch(searchInput.trim());
                    }}
                    className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2"
                >
                    <select
                        value={searchBy}
                        onChange={(e) => setSearchBy(e.target.value as "nama" | "email")}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                        <option value="nama">Nama</option>
                        <option value="email">Email</option>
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
                        className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                    >
                        Cari
                    </button>
                </form>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs min-w-[720px]">
                        <thead>
                            <tr className="bg-slate-100 text-slate-600 uppercase text-[11px] font-bold border-b-2 border-teal-400">
                                <th className="px-4 py-3 w-14 text-center">No</th>
                                <th className="px-4 py-3">Nama</th>
                                <th className="px-4 py-3">Email</th>
                                <th className="px-4 py-3">Fungsi</th>
                                <th className="px-4 py-3">Level</th>
                                <th className="px-4 py-3 text-center">Petugas Spesial</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                        Memuat data pengguna...
                                    </td>
                                </tr>
                            ) : items.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400 italic">
                                        Tidak ada data pengguna.
                                    </td>
                                </tr>
                            ) : (
                                items.map((u, idx) => {
                                    const isSpecial = Boolean(u.is_petugas_special);
                                    return (
                                        <tr key={u.id} className="odd:bg-slate-50/60 hover:bg-slate-100/80">
                                            <td className="px-4 py-2.5 text-center text-slate-500">
                                                {(page - 1) * perPage + idx + 1}
                                            </td>
                                            <td className="px-4 py-2.5 font-semibold text-slate-900">{u.name}</td>
                                            <td className="px-4 py-2.5 text-slate-600">{u.email}</td>
                                            <td className="px-4 py-2.5 text-slate-600">{u.bidang?.name || "-"}</td>
                                            <td className="px-4 py-2.5 font-semibold text-slate-700">
                                                {u.role?.name || "-"}
                                            </td>
                                            <td className="px-4 py-2.5 text-center">
                                                <button
                                                    type="button"
                                                    disabled={togglingId === u.id}
                                                    onClick={() => handleToggleSpecial(u)}
                                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                                                        isSpecial
                                                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                                            : "border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100"
                                                    }`}
                                                >
                                                    <ShieldCheck className="h-3.5 w-3.5" />
                                                    <span>{isSpecial ? "Spesial" : "Biasa"}</span>
                                                </button>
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
                    itemLabel="pengguna"
                />
            </div>
        </div>
    );
}
