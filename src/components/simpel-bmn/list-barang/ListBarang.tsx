"use client";
import api from "@/utils/api";
import { Icon } from "@iconify/react";
import Link from "next/link";
import { useEffect, useState, useRef, useCallback } from "react";

export default function ListBarangSimpelBmn() {
    const [dataBarang, setDataBarang] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [kodeBarangOrNameFilter, setKodeBarangOrNameFilter] = useState("");
    const [nupFilter, setNupFilter] = useState("");
    const [merkFilter, setMerkFilter] = useState("");
    const [kondisiFilter, setKondisiFilter] = useState("");

    const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const debounce = useCallback((fn: () => void, delay: number) => {
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(fn, delay);
    }, []);

    const rowNumber = (index: number) => (currentPage - 1) * perPage + index + 1;

    useEffect(() => {
        debounce(() => {
            api.get(`${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-barang-all`, {
                params: {
                    per_page: perPage,
                    kode_or_name: kodeBarangOrNameFilter,
                    nup: nupFilter,
                    merk: merkFilter,
                    kondisi: kondisiFilter,
                },
            })
                .then(({ data }) => {
                    setDataBarang(data)
                    setCurrentPage(data?.current_page);
                    setPerPage(data?.per_page);
                })
                .catch((err) => {
                    console.log(err);
                });
        }, 500);
    }, [perPage, kodeBarangOrNameFilter, nupFilter, merkFilter, kondisiFilter, debounce]);

    const filterKodeOrNameHander = (v: string) => {
        setKodeBarangOrNameFilter(v);
    }

    const filterMerkHander = (v: string) => {
        setMerkFilter(v);
    }

    const getKondisiBadgeClass = (kondisi?: string) => {
        const k = (kondisi || "").toLowerCase();
        if (k === "baik") return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
        if (k.includes("ringan") || k.includes("proses")) return "bg-amber-50 text-amber-700 border-amber-200/80";
        if (k.includes("berat")) return "bg-rose-50 text-rose-700 border-rose-200/80";
        return "bg-slate-100 text-slate-700 border-slate-200/80";
    };

    return (
        <div className="mx-auto max-w-7xl space-y-4 sm:space-y-5">
            {/* Baris Navigasi Kembali ke Beranda SIMPEL BMN */}
            <div className="flex items-center justify-between gap-2">
                <Link
                    href="/simpel-bmn"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:border-[#005baa]/40 hover:bg-blue-50/60 hover:text-[#005baa] transition"
                >
                    <Icon icon="solar:arrow-left-linear" width={16} />
                    <span>Kembali ke SIMPEL BMN</span>
                </Link>
            </div>

            {/* Hero Banner — Selaras dengan Tema Pemeliharaan Rutin */}
            <div className="relative rounded-2xl bg-gradient-to-r from-[#072448] via-[#0b3c68] to-[#005baa] p-4 sm:p-6 text-white shadow-md">
                <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                    <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-blue-400/10 blur-2xl" />
                    <div className="absolute right-24 bottom-0 h-40 w-40 rounded-full bg-sky-300/10 blur-xl" />
                </div>

                <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200 border border-emerald-300/30">
                                <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                                SIMPEL BMN
                            </span>
                            {typeof dataBarang?.total === "number" && (
                                <span className="text-[11px] font-mono text-blue-100/80">
                                    Total Aset: {dataBarang.total}
                                </span>
                            )}
                        </div>
                        <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                            DAFTAR BARANG BMN
                        </h1>
                        <p className="text-xs sm:text-sm text-blue-100/85 max-w-2xl">
                            Inventaris master barang milik negara BBPOM di Mataram beserta kode BMN, NUP, merk, kondisi, dan lokasi penempatan.
                        </p>
                    </div>
                </div>
            </div>

            {/* Toolbar Filter & Pencarian — Selaras dengan Pemeliharaan Rutin */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-3 sm:p-4 shadow-2xs">
                <div className="flex flex-wrap items-center gap-2">
                    {/* Cari Kode Barang / Nama */}
                    <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
                        <Icon
                            icon="solar:magnifer-linear"
                            width={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            value={kodeBarangOrNameFilter}
                            placeholder="Cari kode barang atau nama..."
                            onChange={(e) => filterKodeOrNameHander(e.currentTarget.value)}
                            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        />
                        {kodeBarangOrNameFilter && (
                            <button
                                type="button"
                                onClick={() => filterKodeOrNameHander("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                title="Bersihkan"
                            >
                                <Icon icon="solar:close-circle-bold" width={14} />
                            </button>
                        )}
                    </div>

                    {/* Cari NUP */}
                    <div className="relative w-full sm:w-36">
                        <Icon
                            icon="solar:hashtag-linear"
                            width={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            inputMode="numeric"
                            value={nupFilter}
                            placeholder="Filter NUP..."
                            onChange={(e) => setNupFilter(e.currentTarget.value)}
                            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        />
                        {nupFilter && (
                            <button
                                type="button"
                                onClick={() => setNupFilter("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                title="Bersihkan"
                            >
                                <Icon icon="solar:close-circle-bold" width={14} />
                            </button>
                        )}
                    </div>

                    {/* Cari Merk */}
                    <div className="relative flex-1 min-w-[160px] sm:max-w-[220px]">
                        <Icon
                            icon="solar:tag-linear"
                            width={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            value={merkFilter}
                            placeholder="Cari merk..."
                            onChange={(e) => filterMerkHander(e.currentTarget.value)}
                            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        />
                        {merkFilter && (
                            <button
                                type="button"
                                onClick={() => filterMerkHander("")}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                title="Bersihkan"
                            >
                                <Icon icon="solar:close-circle-bold" width={14} />
                            </button>
                        )}
                    </div>

                    {/* Filter Kondisi */}
                    <select
                        value={kondisiFilter}
                        onChange={(e) => setKondisiFilter(e.target.value)}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                    >
                        <option value="">Semua Kondisi</option>
                        <option value="Baik">Baik</option>
                        <option value="Rusak Ringan">Rusak Ringan</option>
                        <option value="Rusak Berat">Rusak Berat</option>
                        <option value="Proses Perbaikan">Proses Perbaikan</option>
                    </select>

                    {/* Per Halaman */}
                    <select
                        value={perPage}
                        onChange={(e) => setPerPage(Number(e.target.value))}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition ml-auto"
                        title="Tampilkan per halaman"
                    >
                        <option value="5">5 / hal</option>
                        <option value="10">10 / hal</option>
                        <option value="25">25 / hal</option>
                        <option value="50">50 / hal</option>
                    </select>
                </div>
            </div>

            {/* Tabel Daftar Barang — Selaras dengan Pemeliharaan Rutin */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-700 font-semibold text-[11px] uppercase tracking-wider">
                                <th className="px-3.5 py-3 text-center w-12">NO</th>
                                <th className="px-3.5 py-3 whitespace-nowrap">KODE BARANG</th>
                                <th className="px-3.5 py-3 text-center">NUP</th>
                                <th className="px-3.5 py-3">NAMA BARANG</th>
                                <th className="px-3.5 py-3">MERK</th>
                                <th className="px-3.5 py-3 text-center">KONDISI</th>
                                <th className="px-3.5 py-3">LOKASI</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {dataBarang?.data?.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-slate-400">
                                        <div className="flex flex-col items-center gap-1.5">
                                            <Icon icon="solar:box-minimalistic-linear" width={28} className="text-slate-300" />
                                            <span className="font-semibold text-xs">Belum ada data barang</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                dataBarang?.data?.map((item: any, index: number) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-3.5 py-3 text-center font-mono text-slate-500">
                                            {rowNumber(index)}
                                        </td>
                                        <td className="px-3.5 py-3 whitespace-nowrap">
                                            <span className="inline-flex rounded-md bg-blue-50/70 px-2 py-0.5 text-[11px] font-mono font-semibold text-[#005baa] border border-blue-100">
                                                {item.kode}
                                            </span>
                                        </td>
                                        <td className="px-3.5 py-3 text-center font-mono font-semibold text-slate-700">
                                            {item.nup}
                                        </td>
                                        <td className="px-3.5 py-3 font-semibold text-slate-900 uppercase">
                                            {item.nama}
                                        </td>
                                        <td className="px-3.5 py-3 text-slate-600 uppercase">
                                            {item.merk || <span className="text-slate-300">-</span>}
                                        </td>
                                        <td className="px-3.5 py-3 text-center whitespace-nowrap">
                                            {item.kondisi ? (
                                                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${getKondisiBadgeClass(item.kondisi)}`}>
                                                    {item.kondisi}
                                                </span>
                                            ) : (
                                                <span className="text-slate-300">-</span>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-3 text-slate-600 uppercase">
                                            {item.lokasi || <span className="text-slate-300">-</span>}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Footer */}
                {dataBarang?.links?.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3">
                        <span className="text-xs text-slate-500">
                            Menampilkan <strong className="text-slate-700">{dataBarang?.data?.length ?? 0}</strong>
                            {typeof dataBarang?.total === "number" ? (
                                <> dari <strong className="text-slate-700">{dataBarang.total}</strong> barang</>
                            ) : (
                                " barang"
                            )}
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                            {dataBarang?.links?.map((link: any, index: number) => (
                                <button
                                    key={index}
                                    type="button"
                                    disabled={!link.url}
                                    className={`h-8 min-w-[32px] px-2.5 rounded-lg text-xs font-semibold transition ${
                                        link.active
                                            ? "bg-[#005baa] text-white shadow-2xs"
                                            : link.url
                                            ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                            : "border border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed"
                                    }`}
                                    onClick={() => {
                                        if (link.url) {
                                            const url = new URL(link.url, window.location.origin);
                                            url.searchParams.set("per_page", String(perPage));
                                            api.get(url.toString())
                                                .then(({ data }) => {
                                                    setDataBarang(data);
                                                    setCurrentPage(data?.current_page);
                                                    setPerPage(data?.per_page);
                                                });
                                        }
                                    }}
                                >
                                    <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}