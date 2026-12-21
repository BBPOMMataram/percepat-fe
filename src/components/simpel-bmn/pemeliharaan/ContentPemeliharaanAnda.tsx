import { showAlert } from "@/features/alertSlice";
import api from "@/utils/api";
import { Icon } from "@iconify/react";
import dayjs from "dayjs";
import { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";

interface ContentPemeliharaanAndaProps {
    dataAnda: any; // Renamed from dataAll to dataAnda for clarity
    setDataAnda: (data: any) => void; // Renamed from setDataAll to setDataAnda for clarity
    mergedDataAll?: any[];
    currentUserId: number | undefined;
    handleOpenDetail: (code: string) => void;
    isLoading: boolean;
    setIsloading: (loading: boolean) => void;
    statusFilter: string; // New prop
    setStatusFilter: (status: string) => void; // New prop
}

export default function ContentPemeliharaanAnda({ dataAnda, setDataAnda, currentUserId, handleOpenDetail, isLoading, setIsloading, statusFilter, setStatusFilter }: ContentPemeliharaanAndaProps) {
    const [perPage, setPerPage] = useState<string>("10");
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [localMergedData, setLocalMergedData] = useState<any[]>([]);
    const [deleteTargetCode, setDeleteTargetCode] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);
    const dispatch = useDispatch();

    const canCancelSubmission = (item: any): boolean => {
        if (String(item?.status || "").toLowerCase() !== "open") return false;
        if (item?.petugas_id || item?.petugas) return false;
        if (typeof item?.can_cancel === "boolean") return item.can_cancel;
        if (typeof item?.processed_disposisi_count === "number" && item.processed_disposisi_count > 0) return false;
        if (typeof item?.disposisi_count === "number" && item.disposisi_count > 1) return false;
        return true;
    };

    const handleConfirmDelete = async () => {
        if (!deleteTargetCode || deleting) return;
        setDeleting(true);
        try {
            await api.delete(
                `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/delete-new-pemeliharaan/${encodeURIComponent(deleteTargetCode)}`
            );
            dispatch(
                showAlert({
                    type: "success",
                    message: "Pengajuan Dibatalkan",
                    description: `Pengajuan #${deleteTargetCode} berhasil dibatalkan dan dihapus.`,
                })
            );
            if (Array.isArray(dataAnda)) {
                setDataAnda(dataAnda.filter((item: any) => item.code !== deleteTargetCode));
            } else if (dataAnda?.data) {
                setDataAnda({
                    ...dataAnda,
                    data: dataAnda.data.filter((item: any) => item.code !== deleteTargetCode),
                    total: Math.max(0, Number(dataAnda.total || 1) - 1),
                });
            }
            setDeleteTargetCode(null);
        } catch (err: any) {
            const msg = err?.response?.data?.message || "Gagal membatalkan pengajuan pemeliharaan.";
            dispatch(showAlert({ type: "error", message: msg, description: msg }));
        } finally {
            setDeleting(false);
        }
    };

    // move ratedCodes here because we read/write it in effects below
    const [ratedCodes, setRatedCodes] = useState<Record<string, boolean>>({});
    // persisted rated codes & local ratings to reflect immediately across views
    const [localRatings, setLocalRatings] = useState<Record<string, { rating: number; comment?: string }>>(() => {
        try {
            const raw = localStorage.getItem('pemeliharaan_local_ratings');
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem('pemeliharaan_local_ratings', JSON.stringify(localRatings));
        } catch (e) { }
    }, [localRatings]);

    useEffect(() => {
        // load ratedCodes from localStorage as well
        try {
            const raw = localStorage.getItem('pemeliharaan_rated_codes');
            if (raw) setRatedCodes(JSON.parse(raw));
        } catch (e) { }
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem('pemeliharaan_rated_codes', JSON.stringify(ratedCodes));
        } catch (e) { }
    }, [ratedCodes]);

    // Sync perPage and currentPage with dataAnda response
    useEffect(() => {
        if (dataAnda?.per_page) {
            setPerPage(String(dataAnda.per_page));
        }
        if (dataAnda?.current_page) {
            setCurrentPage(dataAnda.current_page);
        }
    }, [dataAnda?.per_page, dataAnda?.current_page]);

    // Internal Merge Logic (Consistent with ContentPemeliharaanAll)
    useEffect(() => {
        const sourceData = dataAnda?.data || dataAnda;
        if (!Array.isArray(sourceData)) return;

        const ids = [...new Set(
            sourceData
                .map((item: any) => item.pelapor?.external_user_id)
                .filter(Boolean)
        )];

        if (ids.length === 0) {
            setLocalMergedData(sourceData);
            return;
        }

        api.post(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-user-batch`, { ids })
            .then(res => {
                const authMap = Object.fromEntries(
                    res.data.map((u: any) => [u.id, u])
                );

                setLocalMergedData(
                    sourceData.map((item: any) => ({
                        ...item,
                        pelapor: item.pelapor
                            ? {
                                ...item.pelapor,
                                auth_user: authMap[item.pelapor.external_user_id] || null,
                            }
                            : null
                    }))
                );
            })
            .catch(() => setLocalMergedData(sourceData));
    }, [dataAnda]);

    // Tentukan apakah data dari server terpaginasi atau hanya array mentah
    const hasPagination = dataAnda?.data !== undefined;

    // Data yang akan ditampilkan dengan filter status dan slicing (jika client-side)
    const displayData = useMemo(() => {
        let source = localMergedData || [];

        // Filter status lokal (sebagai cadangan jika backend tidak memfilter)
        if (statusFilter !== "all") {
            source = source.filter(item => item.status?.toLowerCase() === statusFilter.toLowerCase());
        }

        if (hasPagination) return source;

        // Client-side pagination logic
        const start = (currentPage - 1) * parseInt(perPage);
        return source.slice(start, start + parseInt(perPage));
    }, [localMergedData, hasPagination, currentPage, perPage, statusFilter]);

    // Kalkulasi total items dan pages
    const totalItems = hasPagination ? (dataAnda?.total ?? 0) : (localMergedData?.length || 0);
    const totalPages = hasPagination ? (dataAnda?.last_page || 1) : Math.ceil(totalItems / parseInt(perPage));

    const getStartingNumber = () => {
        const page = hasPagination ? (dataAnda?.current_page || 1) : currentPage;
        return (page - 1) * parseInt(perPage) + 1;
    };

    // Handle per page change
    const handlePerPageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newPerPage = e.target.value;
        setPerPage(newPerPage);
        setCurrentPage(1);

        setIsloading(true);
        const firstValidLink = dataAnda?.links?.find((l: any) => l.url !== null);
        const baseUrl = firstValidLink?.url?.split('?')[0] || `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-by-user`;

        const url = new URL(baseUrl);
        url.searchParams.set('page', '1');
        url.searchParams.set('per_page', newPerPage);
        if (statusFilter !== "all") {
            url.searchParams.set('status', statusFilter);
        }
        api.get(url.toString())
            .then(res => {
                setDataAnda(res.data);
                setIsloading(false);
            })
            .catch(() => setIsloading(false));
    };

    // Handle status filter change
    const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const newStatus = e.target.value;
        setStatusFilter(newStatus);
        setCurrentPage(1);

        setIsloading(true);
        const firstValidLink = dataAnda?.links?.find((l: any) => l.url !== null);
        const baseUrl = firstValidLink?.url?.split('?')[0] || `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-by-user`;

        const url = new URL(baseUrl);
        url.searchParams.set('page', '1');
        url.searchParams.set('per_page', perPage);
        if (newStatus !== "all") {
            url.searchParams.set('status', newStatus);
        }

        api.get(url.toString())
            .then(res => {
                setDataAnda(res.data);
                setIsloading(false);
            })
            .catch(() => setIsloading(false));
    };

    // Handle page change
    const handlePageChange = (page: number) => {
        if (page < 1 || page > totalPages) return;

        setIsloading(true);
        const firstValidLink = dataAnda?.links?.find((l: any) => l.url !== null);
        const baseUrl = firstValidLink?.url?.split('?')[0] || `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-by-user`;

        const url = new URL(baseUrl);
        url.searchParams.set('page', String(page));
        url.searchParams.set('per_page', perPage);
        if (statusFilter !== "all") url.searchParams.set('status', statusFilter);

        api.get(url.toString()).then(res => {
            setDataAnda(res.data);
            setIsloading(false);
        }).catch(() => setIsloading(false));
    };

    // Generate page numbers for pagination
    const getPageNumbers = () => {
        const pages: (number | string)[] = [];
        const maxVisiblePages = 5;

        if (totalPages <= maxVisiblePages + 2) {
            for (let i = 1; i <= totalPages; i++) {
                pages.push(i);
            }
        } else {
            pages.push(1);

            if (currentPage > 3) {
                pages.push("...");
            }

            const start = Math.max(2, currentPage - 1);
            const end = Math.min(totalPages - 1, currentPage + 1);

            for (let i = start; i <= end; i++) {
                pages.push(i);
            }

            if (currentPage < totalPages - 2) {
                pages.push("...");
            }

            pages.push(totalPages);
        }

        return pages;
    };

    // Rating modal state
    const [showRatingModal, setShowRatingModal] = useState(false);
    const [ratingCode, setRatingCode] = useState<string | null>(null);
    const [ratingValue, setRatingValue] = useState<number>(5);
    const [ratingComment, setRatingComment] = useState<string>("");
    const [submittingRating, setSubmittingRating] = useState(false);

    const handleOpenRating = (code: string) => {
        setRatingCode(code);
        setRatingValue(5);
        setRatingComment("");
        setShowRatingModal(true);
    };

    const handleCloseRating = () => {
        if (submittingRating) return;
        setShowRatingModal(false);
        setRatingCode(null);
    };

    const handleSubmitRating = async () => {
        if (!ratingCode) return;
        const code = ratingCode;
        const rating = Math.min(5, Math.max(1, Math.round(ratingValue)));

        setSubmittingRating(true);
        try {
            const url = `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN || ''}/api/rate-new-pemeliharaan`;
            const res = await api.post(url, { code, rating, comment: ratingComment || undefined });

            // mark as rated locally
            setRatedCodes(prev => ({ ...prev, [code]: true }));

            // fetch latest detail to obtain stored rating (in case backend returns it elsewhere)
            try {
                const detail = await api.post(`${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-detail`, { code });
                const ratingData = detail?.data?.rating ?? (detail?.data?.rating_value ? { rating: detail.data.rating_value, comment: detail.data.rating_comment } : null);
                if (ratingData) {
                    setLocalRatings(prev => ({ ...prev, [code]: { rating: ratingData.rating ?? ratingData, comment: ratingData.comment } }));
                } else {
                    // fallback use what user just submitted
                    setLocalRatings(prev => ({ ...prev, [code]: { rating, comment: ratingComment || undefined } }));
                }
            } catch (e) {
                setLocalRatings(prev => ({ ...prev, [code]: { rating, comment: ratingComment || undefined } }));
            }

            // notify other components to refresh if they wish
            try {
                window.dispatchEvent(new CustomEvent('pemeliharaan:rating-updated', { detail: { code } }));
                // also request global refetch from server for lists
                window.dispatchEvent(new Event('pemeliharaan:refetch'));
            } catch (e) { }

            setShowRatingModal(false);
            setRatingCode(null);
            dispatch(showAlert({ type: 'success', message: 'Terima kasih, rating berhasil dikirim.', description: res?.data?.message || 'Terima kasih, rating berhasil dikirim.' }));
        } catch (error: any) {
            console.error('Submit rating error', error);
            const errMsg = error?.response?.data?.message || error?.message || 'Gagal mengirim rating. Silakan coba lagi.';
            dispatch(showAlert({ type: 'error', message: errMsg, description: errMsg }));
        } finally {
            setSubmittingRating(false);
        }
    };

    // helper to get displayed rating (prefer localRatings overlay)
    const getDisplayedRating = (code: string, item: any) => {
        if (localRatings[code]) return localRatings[code];
        const rVal = item.rating?.rating ?? item.rating ?? null;
        const rComment = item.rating?.comment ?? item.rating_comment ?? null;
        if (!rVal) return null;
        return { rating: Number(rVal), comment: rComment };
    }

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
                    Total Laporan Anda: <strong className="text-slate-800">{totalItems}</strong>
                </span>
            </div>

            {/* Tabel Pemeliharaan Anda — Selaras dengan Pemeliharaan Rutin */}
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
                                <th className="px-3.5 py-3 whitespace-nowrap">TANGGAL LAPOR</th>
                                <th className="px-3.5 py-3">PELAPOR</th>
                                <th className="px-3.5 py-3 text-center">RATING</th>
                                <th className="px-3.5 py-3 text-center">AKSI</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {displayData.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="py-12 text-center text-slate-400">
                                        <div className="flex flex-col items-center gap-1.5">
                                            <Icon icon="solar:inbox-line-linear" width={28} className="text-slate-300" />
                                            <span className="font-semibold text-xs">
                                                {statusFilter !== "all"
                                                    ? `Tidak ada data pemeliharaan dengan status "${statusFilter}"`
                                                    : "Belum ada data pemeliharaan"}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                displayData.map((item, index) => (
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
                                        <td className="px-3.5 py-3 whitespace-nowrap">
                                            <div className="font-semibold text-slate-800">
                                                {dayjs(item.created_at).format("DD MMM YYYY")}
                                            </div>
                                            <div className="text-[11px] font-mono text-slate-400">
                                                {dayjs(item.created_at).format("HH:mm:ss")}
                                            </div>
                                        </td>
                                        <td className="px-3.5 py-3 font-medium text-slate-800 uppercase">
                                            {item.pelapor?.auth_user?.call_name || item.pelapor?.auth_user?.name || "-"}
                                        </td>
                                        <td className="px-3.5 py-3 text-center">
                                            {(() => {
                                                const dr = getDisplayedRating(item.code, item);
                                                if (!dr) return <span className="text-slate-300">-</span>;
                                                const rounded = Math.round(Number(dr.rating));
                                                return (
                                                    <div className="inline-flex items-center justify-center gap-1.5">
                                                        <span className="text-amber-400 text-xs tracking-tight">
                                                            {Array.from({ length: 5 }, (_, i) => (i < rounded ? "★" : "☆")).join("")}
                                                        </span>
                                                        <span className="text-[11px] font-semibold text-slate-600">{rounded}/5</span>
                                                        {dr.comment && (
                                                            <button
                                                                type="button"
                                                                className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500 tooltip"
                                                                data-tip={dr.comment}
                                                            >
                                                                i
                                                            </button>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                        </td>
                                        <td className="px-3.5 py-3 text-center">
                                            <div className="flex items-center justify-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenDetail(item.code)}
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#005baa]/40 hover:bg-blue-50/60 hover:text-[#005baa] transition"
                                                >
                                                    <Icon icon="solar:eye-linear" width={15} />
                                                    <span className="hidden lg:inline">Detail</span>
                                                </button>

                                                {/* Show Rate button only for items reported by current user and not already rated locally */}
                                                {String(item.pelapor?.external_user_id) === String(currentUserId) && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenRating(item.code)}
                                                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed transition"
                                                        disabled={Boolean(ratedCodes[item.code]) || Boolean(item.rating) || item.status !== "closed"}
                                                        title={
                                                            Boolean(ratedCodes[item.code]) || Boolean(item.rating)
                                                                ? "Sudah dirating"
                                                                : item.status !== "closed"
                                                                ? "Pemeliharaan belum closed"
                                                                : "Beri rating"
                                                        }
                                                    >
                                                        <Icon icon="solar:star-bold" width={14} />
                                                        <span className="hidden lg:inline">Rate</span>
                                                    </button>
                                                )}
                                                {canCancelSubmission(item) && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTargetCode(item.code)}
                                                        title="Batalkan / Hapus pengajuan ini"
                                                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                                                    >
                                                        <Icon icon="solar:trash-bin-trash-linear" width={14} />
                                                        <span className="hidden lg:inline">Batal</span>
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {hasPagination ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3">
                        <span className="text-xs text-slate-500">
                            Menampilkan <strong className="text-slate-700">{displayData.length}</strong> dari{" "}
                            <strong className="text-slate-700">{totalItems}</strong> data
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                            {dataAnda?.links?.map((link: any, index: number) => (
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
                                            url.searchParams.set("per_page", perPage);
                                            if (statusFilter !== "all") {
                                                url.searchParams.set("status", statusFilter);
                                            }
                                            setIsloading(true);
                                            api.get(url.toString())
                                                .then(res => {
                                                    setDataAnda(res.data);
                                                    setIsloading(false);
                                                })
                                                .catch(() => setIsloading(false));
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
                                {getPageNumbers().map((page, index) => (
                                    <button
                                        key={index}
                                        type="button"
                                        disabled={page === "..."}
                                        className={`h-8 min-w-[32px] px-2.5 rounded-lg text-xs font-semibold transition ${
                                            page === currentPage
                                                ? "bg-[#005baa] text-white shadow-2xs"
                                                : page === "..."
                                                ? "text-slate-400 cursor-default"
                                                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                        }`}
                                        onClick={() => typeof page === "number" && handlePageChange(page)}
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

            {/* Rating Modal */}
            {showRatingModal && ratingCode && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-5 space-y-4">
                        <div>
                            <h3 className="text-base font-bold text-slate-900">Beri Rating Pemeliharaan</h3>
                            <p className="text-xs text-slate-500 mt-0.5">Kode Laporan: <span className="font-mono font-semibold text-[#005baa]">{ratingCode}</span></p>
                        </div>
                        <div className="flex items-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((v) => (
                                <button
                                    key={v}
                                    type="button"
                                    onClick={() => setRatingValue(v)}
                                    className={`h-9 w-9 rounded-xl text-lg transition ${
                                        v <= ratingValue ? "bg-amber-50 text-amber-400 border border-amber-200" : "bg-slate-50 text-slate-300 border border-slate-200"
                                    }`}
                                    aria-label={`Set rating ${v}`}
                                >
                                    {v <= ratingValue ? "★" : "☆"}
                                </button>
                            ))}
                            <span className="ml-2 text-xs font-semibold text-slate-600">{ratingValue} / 5</span>
                        </div>
                        <textarea
                            value={ratingComment}
                            onChange={(e) => setRatingComment(e.target.value)}
                            placeholder="Tambahkan komentar (opsional)"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                            rows={3}
                        />

                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                                onClick={handleCloseRating}
                                disabled={submittingRating}
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                className="h-9 rounded-xl bg-[#005baa] px-4 text-xs font-semibold text-white hover:bg-[#00448a] disabled:opacity-50 transition"
                                onClick={handleSubmitRating}
                                disabled={submittingRating}
                            >
                                {submittingRating ? "Mengirim..." : "Kirim Rating"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Konfirmasi Batalkan / Hapus Pengajuan */}
            {deleteTargetCode && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !deleting) setDeleteTargetCode(null);
                    }}
                >
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                                <Icon icon="solar:danger-triangle-bold" width={22} />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Batalkan / Hapus Pengajuan #{deleteTargetCode}?
                                </h3>
                                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                    Pengajuan pemeliharaan beserta daftar barang dan riwayat disposisinya akan dihapus. Tindakan ini tidak dapat dibatalkan.
                                </p>
                            </div>
                        </div>
                        <div className="mt-6 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setDeleteTargetCode(null)}
                                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
                            >
                                Tutup
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleConfirmDelete}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition disabled:opacity-60 cursor-pointer"
                            >
                                {deleting ? "Menghapus..." : "Ya, Batalkan & Hapus"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
