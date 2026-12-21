"use client";
import { RootState } from "@/redux/store";
import api from "@/utils/api";
import { Icon } from "@iconify/react";
import dayjs from "dayjs";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import ModalDisposisiPemeliharaan from "./ModalDisposisiPemeliharaan";

export default function ContentDisposisi({
    dataDisposisi,
    setDataDisposisi,
    handleOpenDetail,
    updateDataDisposisi,
    isLoading,
    setIsloading,
    statusFilter,
    setStatusFilter
}: {
    dataDisposisi: any,
    setDataDisposisi: (data: any) => void,
    handleOpenDetail: (code: string) => void,
    updateDataDisposisi: (status?: string, perPage?: string) => void,
    isLoading: boolean,
    setIsloading: (loading: boolean) => void,
    statusFilter: string,
    setStatusFilter: (status: string) => void
}) {
    const [showModalDiposisiPemeliharaan, setShowModalDiposisiPemeliharaan] = useState(false);
    const [code, setCode] = useState<string>("");
    const [perPage, setPerPage] = useState<string>("10");
    const [currentPage, setCurrentPage] = useState<number>(1);

    const { user } = useSelector((state: RootState) => state.auth);

    // dataDisposisi sudah di-merge dari parent — langsung pakai
    const disposisiData = useMemo(() => {
        return dataDisposisi?.data || dataDisposisi || [];
    }, [dataDisposisi]);

    const hasPagination = dataDisposisi?.data !== undefined;

    useEffect(() => {
        if (hasPagination && dataDisposisi?.per_page) {
            setPerPage(String(dataDisposisi.per_page));
        }
    }, [hasPagination, dataDisposisi?.per_page]);

    const getStartingNumber = () => {
        if (!hasPagination) return 1;
        if (!dataDisposisi?.current_page || dataDisposisi?.current_page === 1) return 1;
        return (dataDisposisi.current_page - 1) * parseInt(perPage) + 1;
    };

    const handlePerPageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const v = e.target.value;
        setPerPage(v);
        setCurrentPage(1);
        updateDataDisposisi(statusFilter, v);
    };

    const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const v = e.target.value;
        setStatusFilter(v);
        setCurrentPage(1);
        updateDataDisposisi(v, perPage);
    };

    const handlePageChange = (page: number) => {
        const totalPages = Math.ceil((Array.isArray(disposisiData) ? disposisiData.length : 0) / parseInt(perPage));
        if (page < 1 || page > totalPages) return;
        setCurrentPage(page);
    };

    const handleOpenDisposisi = (code: string) => {
        setCode(code);
        setShowModalDiposisiPemeliharaan(true);
    };

    // Tampilkan data — tidak ada merge lokal, langsung dari parent
    const getDisplayData = () => {
        const source = Array.isArray(disposisiData) ? disposisiData : [];
        const filtered = statusFilter === "all"
            ? source
            : source.filter((item: any) => item.status?.toLowerCase() === statusFilter.toLowerCase());

        if (hasPagination) return filtered;
        const start = (currentPage - 1) * parseInt(perPage);
        return filtered.slice(start, start + parseInt(perPage));
    };

    const displayData = getDisplayData();
    const totalPages = Math.ceil((Array.isArray(disposisiData) ? disposisiData.length : 0) / parseInt(perPage));

    return (
        <div className="space-y-4">
            {/* Toolbar Filter — Selaras dengan Pemeliharaan Rutin */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-3 sm:p-4 shadow-2xs flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                    <select
                        value={statusFilter}
                        onChange={handleStatusFilterChange}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                    >
                        <option value="all">Semua Status</option>
                        <option value="open">Status: Open</option>
                        <option value="closed">Status: Closed</option>
                    </select>

                    <select
                        value={perPage}
                        onChange={handlePerPageChange}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        title="Tampilkan per halaman"
                    >
                        <option value="5">5 / hal</option>
                        <option value="10">10 / hal</option>
                        <option value="25">25 / hal</option>
                        <option value="50">50 / hal</option>
                    </select>
                </div>

                <span className="text-xs text-slate-500">
                    Total Disposisi: <strong className="text-slate-800">{hasPagination ? (dataDisposisi?.total ?? displayData.length) : displayData.length}</strong>
                </span>
            </div>

            {/* Tabel Data Disposisi — Selaras dengan Pemeliharaan Rutin */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-700 font-semibold text-[11px] uppercase tracking-wider">
                                <th className="px-3.5 py-3 text-center w-12">NO</th>
                                <th className="px-3.5 py-3">KODE</th>
                                <th className="px-3.5 py-3 text-center">STATUS</th>
                                <th className="px-3.5 py-3">TIPE BARANG</th>
                                <th className="px-3.5 py-3">KODE BARANG / NUP</th>
                                <th className="px-3.5 py-3">NAMA BARANG</th>
                                <th className="px-3.5 py-3">PELAPOR</th>
                                <th className="px-3.5 py-3 text-center">RATING</th>
                                <th className="px-3.5 py-3 whitespace-nowrap">TANGGAL LAPOR</th>
                                <th className="px-3.5 py-3 text-center">AKSI</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {displayData.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="py-12 text-center text-slate-400">
                                        <div className="flex flex-col items-center gap-1.5">
                                            <Icon icon="solar:inbox-line-linear" width={28} className="text-slate-300" />
                                            <span className="font-semibold text-xs">Belum ada data disposisi Anda</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                displayData.map((item: any, index: number) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-3.5 py-3 text-center font-mono text-slate-500">
                                            {getStartingNumber() + index}
                                        </td>
                                        <td className="px-3.5 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                                            {item.code}
                                        </td>
                                        <td className="px-3.5 py-3 text-center">
                                            {item.status === "open" ? (
                                                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200/80">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                                    Open
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 border border-rose-200/80">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                                                    {item.status === "closed" ? "Closed" : item.status}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-3">
                                            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700 border border-slate-200/70 whitespace-nowrap">
                                                {item.tipe}
                                            </span>
                                        </td>
                                        <td className="px-3.5 py-3">
                                            {item.barang_new_pemeliharaan?.length > 0 ? (
                                                <div className="flex flex-col gap-1">
                                                    {item.barang_new_pemeliharaan.map((b: any) =>
                                                        b.barang ? (
                                                            <span
                                                                key={b.id}
                                                                className="inline-flex w-fit rounded-md bg-blue-50/70 px-2 py-0.5 text-[11px] font-mono font-medium text-[#005baa] border border-blue-100 whitespace-nowrap"
                                                            >
                                                                {b.barang.kode} / {b.barang.nup}
                                                            </span>
                                                        ) : null
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="text-slate-300">-</span>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-3">
                                            {item.barang_new_pemeliharaan?.length > 0 ? (
                                                <div className="flex flex-col gap-1">
                                                    {item.barang_new_pemeliharaan.map((b: any) =>
                                                        b.barang?.nama ? (
                                                            <span
                                                                key={b.id}
                                                                className="text-xs font-medium text-slate-800 leading-snug"
                                                            >
                                                                {b.barang.nama}
                                                            </span>
                                                        ) : null
                                                    )}
                                                </div>
                                            ) : item.barang_new_pemeliharaan_non_bmn?.length > 0 ? (
                                                <div className="flex flex-col gap-1">
                                                    {item.barang_new_pemeliharaan_non_bmn.map((nb: any) => (
                                                        <span
                                                            key={nb.id}
                                                            className="text-xs font-medium text-slate-800 leading-snug"
                                                        >
                                                            {nb.nama_barang || nb.nama || "-"}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="text-slate-300">-</span>
                                            )}
                                        </td>
                                        <td className="px-3.5 py-3 font-medium text-slate-800 uppercase">
                                            {item.pelapor?.auth_user?.call_name || item.pelapor?.auth_user?.name || "-"}
                                        </td>
                                        <td className="px-3.5 py-3 text-center">
                                            {(() => {
                                                const rVal = item.rating?.rating ?? item.rating ?? null;
                                                const rComment = item.rating?.comment ?? item.rating_comment ?? null;
                                                if (!rVal) return <span className="text-slate-300">-</span>;
                                                const rounded = Math.round(Number(rVal));
                                                return (
                                                    <div className="inline-flex items-center justify-center gap-1.5">
                                                        <span className="text-amber-400 text-xs tracking-tight">
                                                            {Array.from({ length: 5 }, (_, i) => (i < rounded ? "★" : "☆")).join("")}
                                                        </span>
                                                        <span className="text-[11px] font-semibold text-slate-600">{rounded}/5</span>
                                                        {rComment && (
                                                            <button
                                                                type="button"
                                                                className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500 tooltip"
                                                                data-tip={rComment}
                                                            >
                                                                i
                                                            </button>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                        </td>
                                        <td className="px-3.5 py-3 whitespace-nowrap">
                                            <div className="font-semibold text-slate-800">
                                                {dayjs(item.created_at).format("DD MMM YYYY")}
                                            </div>
                                            <div className="text-[11px] font-mono text-slate-400">
                                                {dayjs(item.created_at).format("HH:mm:ss")}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-3">
                                            <div className="flex items-center justify-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenDetail(item.code)}
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#005baa]/40 hover:bg-blue-50/60 hover:text-[#005baa] transition tooltip tooltip-left"
                                                    data-tip="Lihat Detail"
                                                >
                                                    <Icon icon="solar:eye-linear" width={15} />
                                                    <span className="hidden lg:inline">Detail</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenDisposisi(item.code)}
                                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#005baa] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00448a] disabled:opacity-40 disabled:cursor-not-allowed transition tooltip tooltip-left"
                                                    data-tip="Lanjutkan Disposisi"
                                                    disabled={item.disposisi_new_pemeliharaan?.at(-1)?.to_user?.external_user_id !== user?.id}
                                                >
                                                    <Icon icon="solar:pen-new-square-bold" width={14} />
                                                    <span className="hidden lg:inline">Lanjut</span>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {hasPagination ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3">
                        <span className="text-xs text-slate-500">
                            Menampilkan <strong className="text-slate-700">{displayData.length}</strong> data
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                            {dataDisposisi?.links?.map((link: any, index: number) => (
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
                                            setIsloading(true);
                                            const url = new URL(link.url);
                                            if (statusFilter !== "all") url.searchParams.set("status", statusFilter);
                                            url.searchParams.set("per_page", perPage);
                                            api.get(url.toString()).then(res => {
                                                setIsloading(false);
                                                setDataDisposisi(res.data);
                                            });
                                        }
                                    }}
                                >
                                    <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    totalPages > 1 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3">
                            <span className="text-xs text-slate-500">
                                Halaman <strong className="text-slate-700">{currentPage}</strong> dari {totalPages}
                            </span>
                            <div className="flex flex-wrap items-center gap-1">
                                <button
                                    type="button"
                                    disabled={currentPage === 1}
                                    className="h-8 min-w-[32px] px-2.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                                    onClick={() => handlePageChange(currentPage - 1)}
                                >
                                    «
                                </button>
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                                    <button
                                        key={page}
                                        type="button"
                                        className={`h-8 min-w-[32px] px-2.5 rounded-lg text-xs font-semibold transition ${
                                            currentPage === page
                                                ? "bg-[#005baa] text-white shadow-2xs"
                                                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                        }`}
                                        onClick={() => handlePageChange(page)}
                                    >
                                        {page}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    disabled={currentPage === totalPages}
                                    className="h-8 min-w-[32px] px-2.5 rounded-lg text-xs font-semibold border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
                                    onClick={() => handlePageChange(currentPage + 1)}
                                >
                                    »
                                </button>
                            </div>
                        </div>
                    )
                )}
            </div>

            <ModalDisposisiPemeliharaan
                show={showModalDiposisiPemeliharaan}
                onClose={() => setShowModalDiposisiPemeliharaan(false)}
                code={code}
                updateDataDisposisi={(status) => updateDataDisposisi(status || statusFilter)}
            />
        </div>
    );
}
