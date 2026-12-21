"use client";

import { useCallback, useEffect, useState } from "react";
import api from "@/utils/api";
import PaginationBar from "@/components/common/PaginationBar";
import { Pencil, Plus, Trash2, X } from "lucide-react";

const SIMPEL_URL = process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN;

interface BidangItem {
    id: number;
    name: string;
}

export default function AdminBidangSimpelBmn() {
    const [items, setItems] = useState<BidangItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [total, setTotal] = useState(0);

    const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<BidangItem | null>(null);
    const [name, setName] = useState("");
    const [saving, setSaving] = useState(false);

    const notify = (ok: boolean, text: string) => {
        setFlash({ ok, text });
        setTimeout(() => setFlash(null), 4000);
    };

    const fetchBidangs = useCallback(async () => {
        setLoading(true);
        try {
            const res = await api.get(`${SIMPEL_URL}/api/admin/bidangs`, {
                params: { page, per_page: perPage },
            });
            setItems(Array.isArray(res.data?.data) ? res.data.data : []);
            setTotal(Number(res.data?.total || 0));
        } catch (err: any) {
            notify(false, err?.response?.data?.message || "Gagal memuat data fungsi/bidang.");
        } finally {
            setLoading(false);
        }
    }, [page, perPage]);

    useEffect(() => {
        fetchBidangs();
    }, [fetchBidangs]);

    const openCreate = () => {
        setEditing(null);
        setName("");
        setModalOpen(true);
    };

    const openEdit = (item: BidangItem) => {
        setEditing(item);
        setName(item.name);
        setModalOpen(true);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;
        setSaving(true);
        try {
            if (editing) {
                const res = await api.put(`${SIMPEL_URL}/api/admin/bidangs/${editing.id}`, {
                    name: name.trim(),
                });
                notify(true, res.data?.message || "Data Fungsi berhasil diubah!");
            } else {
                const res = await api.post(`${SIMPEL_URL}/api/admin/bidangs`, {
                    name: name.trim(),
                });
                notify(true, res.data?.message || "Data Fungsi berhasil ditambahkan!");
            }
            setModalOpen(false);
            fetchBidangs();
        } catch (err: any) {
            notify(false, err?.response?.data?.message || "Gagal menyimpan data fungsi.");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (item: BidangItem) => {
        if (!window.confirm(`Apakah Anda yakin ingin menghapus fungsi "${item.name}"?`)) return;
        try {
            const res = await api.delete(`${SIMPEL_URL}/api/admin/bidangs/${item.id}`);
            notify(true, res.data?.message || "Data Fungsi berhasil dihapus.");
            fetchBidangs();
        } catch (err: any) {
            notify(false, err?.response?.data?.message || "Gagal menghapus data fungsi.");
        }
    };

    return (
        <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-lg font-extrabold text-slate-900 uppercase">Data Fungsi / Bidang</h2>
                    <p className="text-xs text-slate-500">Daftar fungsi/bidang pada modul SIMPEL-BMN.</p>
                </div>
                <button
                    type="button"
                    onClick={openCreate}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 transition cursor-pointer"
                >
                    <Plus className="h-4 w-4" />
                    Tambah Data
                </button>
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
                <table className="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr className="bg-slate-100 text-slate-600 uppercase text-[11px] font-bold border-b-2 border-teal-400">
                            <th className="px-4 py-3 w-16 text-center">No</th>
                            <th className="px-4 py-3">Nama Fungsi / Bidang</th>
                            <th className="px-4 py-3 w-32 text-center">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {loading ? (
                            <tr>
                                <td colSpan={3} className="px-4 py-10 text-center text-slate-400">
                                    Memuat data...
                                </td>
                            </tr>
                        ) : items.length === 0 ? (
                            <tr>
                                <td colSpan={3} className="px-4 py-10 text-center text-slate-400 italic">
                                    Tidak ada data fungsi.
                                </td>
                            </tr>
                        ) : (
                            items.map((item, idx) => (
                                <tr key={item.id} className="odd:bg-slate-50/60 hover:bg-slate-100/80">
                                    <td className="px-4 py-3 text-center text-slate-500">
                                        {(page - 1) * perPage + idx + 1}
                                    </td>
                                    <td className="px-4 py-3 font-semibold text-slate-800">{item.name}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => openEdit(item)}
                                                className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 cursor-pointer"
                                                title="Edit"
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item)}
                                                className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                                title="Hapus"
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

                <PaginationBar
                    currentPage={page}
                    totalItems={total}
                    perPage={perPage}
                    onPageChange={setPage}
                    onPerPageChange={(n) => {
                        setPerPage(n);
                        setPage(1);
                    }}
                    perPageOptions={[10, 25, 50]}
                    itemLabel="fungsi"
                />
            </div>

            {modalOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-4">
                    <form
                        onSubmit={handleSave}
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h3 className="text-sm font-extrabold uppercase text-slate-900">
                                {editing ? "Ubah Fungsi / Bidang" : "Tambah Fungsi / Bidang"}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Nama Fungsi / Bidang *
                            </label>
                            <input
                                type="text"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="mis. Tata Usaha"
                                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                            />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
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
        </div>
    );
}
