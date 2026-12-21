import { showAlert } from "@/features/alertSlice";
import { RootState } from "@/redux/store";
import api from "@/utils/api";
import { Icon } from "@iconify/react";
import dayjs from "dayjs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

export default function ContentPemeliharaanAll({
    dataAll,
    mergedDataAll,       // ← terima dari parent, sudah include auth_user
    setDataAll,
    handleOpenDetail,
    isLoading,
    setIsloading
}: {
    dataAll: any,
    mergedDataAll: any[], // ← prop baru
    setDataAll: (data: any) => void,
    handleOpenDetail: (code: string) => void,
    isLoading: boolean,
    setIsloading: (loading: boolean) => void
}) {
    const dispatch = useDispatch();
    const authUser = useSelector((state: RootState) => state.auth.user);
    // Tidak ada lagi state mergedDataAll lokal — pakai prop dari parent
    const [localMerged, setLocalMerged] = useState<any[]>([])
    const [deleteTargetCode, setDeleteTargetCode] = useState<string | null>(null)
    const [deleting, setDeleting] = useState(false)

    const isOwnSubmission = (item: any): boolean => {
        if (!authUser) return false;
        const extId = item?.pelapor?.external_user_id;
        if (extId && String(extId) === String(authUser.id)) return true;
        const pelaporEmail = item?.pelapor?.email || item?.pelapor?.auth_user?.email;
        if (pelaporEmail && authUser.email && pelaporEmail.toLowerCase() === authUser.email.toLowerCase()) return true;
        return false;
    };

    const canCancelSubmission = (item: any): boolean => {
        if (!isOwnSubmission(item)) return false;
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
            setLocalMerged((prev) => prev.filter((x: any) => x.code !== deleteTargetCode));
            if (dataAll?.data) {
                setDataAll({
                    ...dataAll,
                    data: dataAll.data.filter((x: any) => x.code !== deleteTargetCode),
                    total: Math.max(0, Number(dataAll.total || 1) - 1),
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
    const [perPage, setPerPage] = useState<string>("10")
    const [statusFilter, setStatusFilter] = useState<string>("all")
    const [petugasFilter, setPetugasFilter] = useState<string>("all")
    const [listPetugasBmn, setListPetugasBmn] = useState<any[]>([])

    const [monthMode, setMonthMode] = useState<"none" | "single" | "range">("none")
    const [singleMonth, setSingleMonth] = useState<string>("")
    const [monthFrom, setMonthFrom] = useState<string>("")
    const [monthTo, setMonthTo] = useState<string>("")

    const [searchKodeBarang, setSearchKodeBarang] = useState<string>("")
    const [searchKodeBarangInput, setSearchKodeBarangInput] = useState<string>("")
    const [searchNup, setSearchNup] = useState<string>("")
    const [searchNupInput, setSearchNupInput] = useState<string>("")

    // ── Sync localMerged dari prop parent (sudah di-merge) ───────────────────
    useEffect(() => {
        setLocalMerged(mergedDataAll ?? []);
    }, [mergedDataAll]);

    // ── Terapkan rating lokal dari localStorage ───────────────────────────────
    useEffect(() => {
        const applyRatings = (ratings: Record<string, { rating: number; comment?: string }>) => {
            if (!ratings) return;
            setLocalMerged((prev: any) => prev.map((item: any) => {
                const r = ratings[item.code];
                if (!r) return item;
                return { ...item, rating: { rating: r.rating, comment: r.comment } };
            }));
        };
        try {
            const raw = localStorage.getItem('pemeliharaan_local_ratings');
            if (raw) applyRatings(JSON.parse(raw));
        } catch (e) { }

        const handler = (e: any) => {
            try {
                const stored = JSON.parse(localStorage.getItem('pemeliharaan_local_ratings') || '{}');
                const code = e?.detail?.code;
                if (code) {
                    setLocalMerged((prev: any) => prev.map((item: any) =>
                        item.code === code && stored[code]
                            ? { ...item, rating: { rating: stored[code].rating, comment: stored[code].comment } }
                            : item
                    ));
                } else {
                    applyRatings(stored);
                }
            } catch (err) { }
        };
        window.addEventListener('pemeliharaan:rating-updated', handler as EventListener);
        return () => window.removeEventListener('pemeliharaan:rating-updated', handler as EventListener);
    }, []);

    // Sync perPage with server response
    useEffect(() => {
        if (dataAll?.per_page) setPerPage(String(dataAll.per_page));
    }, [dataAll?.per_page]);

    // Fetch list Petugas BMN untuk filter dropdown
    useEffect(() => {
        api.get(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-petugas-bmn`)
            .then((res) => setListPetugasBmn(res.data))
            .catch((err) => console.log(err));
    }, []);

    const appendMonthParams = (url: URL, mode: "none" | "single" | "range", sm: string, mf: string, mt: string) => {
        if (mode === "single" && sm) url.searchParams.set("month", sm);
        else if (mode === "range") {
            if (mf) url.searchParams.set("month_from", mf);
            if (mt) url.searchParams.set("month_to", mt);
        }
    };

    const getBaseUrl = () =>
        dataAll?.links?.[0]?.url?.split('?')[0] ||
        `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-all`;

    const buildUrl = (
        page: number, pp: string, status: string, petugas: string,
        mode: "none" | "single" | "range", sm: string, mf: string, mt: string, kodeBarang: string, nup: string = searchNup
    ) => {
        const url = new URL(`${getBaseUrl()}?page=${page}&per_page=${pp}`, window.location.origin);
        if (status !== "all") url.searchParams.set("status", status);
        if (petugas !== "all") url.searchParams.set("petugas_id", petugas);
        if (kodeBarang.trim()) url.searchParams.set("kode_barang", kodeBarang.trim());
        if (nup.trim()) url.searchParams.set("nup", nup.trim());
        appendMonthParams(url, mode, sm, mf, mt);
        return url.toString();
    };

    // fetchData: hanya update dataAll — merge dilakukan di parent via useEffect watch dataAll
    const fetchData = (url: string) => {
        setIsloading(true);
        api.get(url)
            .then(res => { setDataAll(res.data); setIsloading(false); })
            .catch(err => { console.log(err); setIsloading(false); });
    };

    const getStartingNumber = () => {
        if (!dataAll?.current_page || dataAll?.current_page === 1) return 1;
        return (dataAll.current_page - 1) * parseInt(perPage) + 1;
    };

    const handlePerPageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const v = e.target.value; setPerPage(v);
        fetchData(buildUrl(1, v, statusFilter, petugasFilter, monthMode, singleMonth, monthFrom, monthTo, searchKodeBarang));
    };
    const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const v = e.target.value; setStatusFilter(v);
        fetchData(buildUrl(1, perPage, v, petugasFilter, monthMode, singleMonth, monthFrom, monthTo, searchKodeBarang));
    };
    const handlePetugasFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const v = e.target.value; setPetugasFilter(v);
        fetchData(buildUrl(1, perPage, statusFilter, v, monthMode, singleMonth, monthFrom, monthTo, searchKodeBarang));
    };
    const handleMonthModeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const v = e.target.value as "none" | "single" | "range";
        setMonthMode(v); setSingleMonth(""); setMonthFrom(""); setMonthTo("");
        fetchData(buildUrl(1, perPage, statusFilter, petugasFilter, "none", "", "", "", searchKodeBarang));
    };
    const handleSingleMonthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const v = e.target.value; setSingleMonth(v);
        if (v) fetchData(buildUrl(1, perPage, statusFilter, petugasFilter, "single", v, "", "", searchKodeBarang));
    };
    const handleMonthFromChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const v = e.target.value; setMonthFrom(v);
        if (v && monthTo) fetchData(buildUrl(1, perPage, statusFilter, petugasFilter, "range", "", v, monthTo, searchKodeBarang));
    };
    const handleMonthToChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const v = e.target.value; setMonthTo(v);
        if (monthFrom && v) fetchData(buildUrl(1, perPage, statusFilter, petugasFilter, "range", "", monthFrom, v, searchKodeBarang));
    };
    const handleSearchKodeBarangChange = (e: React.ChangeEvent<HTMLInputElement>) => setSearchKodeBarangInput(e.target.value);
    const handleSearchKodeBarangSubmit = () => {
        setSearchKodeBarang(searchKodeBarangInput);
        setSearchNup(searchNupInput);
        fetchData(buildUrl(1, perPage, statusFilter, petugasFilter, monthMode, singleMonth, monthFrom, monthTo, searchKodeBarangInput, searchNupInput));
    };
    const handleSearchKodeBarangKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") handleSearchKodeBarangSubmit();
    };
    const handleClearSearchKodeBarang = () => {
        setSearchKodeBarangInput(""); setSearchKodeBarang("");
        fetchData(buildUrl(1, perPage, statusFilter, petugasFilter, monthMode, singleMonth, monthFrom, monthTo, "", searchNup));
    };
    const handleSearchNupChange = (e: React.ChangeEvent<HTMLInputElement>) => setSearchNupInput(e.target.value);
    const handleSearchNupSubmit = () => {
        setSearchNup(searchNupInput);
        setSearchKodeBarang(searchKodeBarangInput);
        fetchData(buildUrl(1, perPage, statusFilter, petugasFilter, monthMode, singleMonth, monthFrom, monthTo, searchKodeBarangInput, searchNupInput));
    };
    const handleSearchNupKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") handleSearchNupSubmit();
    };
    const handleClearSearchNup = () => {
        setSearchNupInput(""); setSearchNup("");
        fetchData(buildUrl(1, perPage, statusFilter, petugasFilter, monthMode, singleMonth, monthFrom, monthTo, searchKodeBarang, ""));
    };

    const handleDownloadPdf = async () => {
        setIsloading(true);
        try {
            const url = new URL(getBaseUrl(), window.location.origin);
            url.searchParams.set("page", "1");
            url.searchParams.set("per_page", "9999");
            if (statusFilter !== "all") url.searchParams.set("status", statusFilter);
            if (petugasFilter !== "all") url.searchParams.set("petugas_id", petugasFilter);
            appendMonthParams(url, monthMode, singleMonth, monthFrom, monthTo);
            if (searchKodeBarang.trim()) url.searchParams.set("kode_barang", searchKodeBarang.trim());
            if (searchNup.trim()) url.searchParams.set("nup", searchNup.trim());

            const res = await api.get(url.toString());
            const rawData: any[] = res.data?.data ?? [];

            // get-user-batch hanya untuk keperluan PDF (data lengkap per_page=9999)
            const ids = [...new Set(
                rawData.flatMap((item: any) => [
                    item.pelapor?.external_user_id,
                    item.petugas?.external_user_id,
                ]).filter(Boolean)
            )];
            let authMap: Record<string, any> = {};
            if (ids.length > 0) {
                const authRes = await api.post(
                    `${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-user-batch`, { ids }
                );
                authMap = Object.fromEntries(authRes.data.map((u: any) => [u.id, u]));
            }

            const mergedRows = rawData.map((item: any) => ({
                ...item,
                pelapor_name: authMap[item.pelapor?.external_user_id]?.call_name || authMap[item.pelapor?.external_user_id]?.name || "-",
                petugas_name: authMap[item.petugas?.external_user_id]?.call_name || authMap[item.petugas?.external_user_id]?.name || "-",
            }));

            const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
            doc.setFontSize(14); doc.setFont("helvetica", "bold");
            doc.text("Laporan Data Pemeliharaan", 14, 15);
            doc.setFontSize(9); doc.setFont("helvetica", "normal");
            const filterInfo = [
                `Status: ${statusFilter === "all" ? "Semua" : statusFilter}`,
                `Petugas: ${petugasFilter === "all" ? "Semua" : listPetugasBmn.find((p) => String(p.user?.id) === petugasFilter)?.user?.call_name || listPetugasBmn.find((p) => String(p.user?.id) === petugasFilter)?.user?.name || petugasFilter}`,
                monthMode === "single" && singleMonth ? `Bulan: ${singleMonth}` : "",
                monthMode === "range" && monthFrom && monthTo ? `Range: ${monthFrom} s/d ${monthTo}` : "",
                `Dicetak: ${dayjs().format("DD MMM YYYY HH:mm")}`,
                `Kode Barang: ${searchKodeBarang.trim() || "Semua"}`,
            ].filter(Boolean).join("   |   ");
            doc.text(filterInfo, 14, 22);

            autoTable(doc, {
                startY: 27,
                head: [["#", "Kode", "Status", "Tipe", "Kode Barang / NUP", "Tanggal Lapor", "Pelapor", "Petugas", "Rating"]],
                body: mergedRows.map((item: any, idx: number) => {
                    const rVal = item.rating?.rating ?? item.rating ?? null;
                    const kodeBarang = item.barang_new_pemeliharaan?.filter((b: any) => b.barang)?.map((b: any) => `${b.barang.kode} / ${b.barang.nup}`).join("\n") || "-";
                    return [idx + 1, item.code, item.status, (item.tipe ?? "").toUpperCase(), kodeBarang, dayjs(item.created_at).format("DD MMM YYYY HH:mm"), item.pelapor_name.toUpperCase(), item.petugas_name.toUpperCase(), rVal ? `${Math.round(Number(rVal))}/5` : "-"];
                }),
                styles: { fontSize: 8, cellPadding: 3, overflow: "linebreak" },
                headStyles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: "bold" },
                alternateRowStyles: { fillColor: [245, 245, 245] },
                columnStyles: { 0: { halign: "center", cellWidth: 8 }, 1: { cellWidth: 20 }, 2: { halign: "center", cellWidth: 18 }, 3: { halign: "center", cellWidth: 18 }, 4: { cellWidth: 45 }, 5: { halign: "center", cellWidth: 35 }, 8: { halign: "center", cellWidth: 16 } },
            });

            const pageCount = (doc as any).internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i); doc.setFontSize(8); doc.setFont("helvetica", "normal");
                doc.text(`Halaman ${i} dari ${pageCount}`, doc.internal.pageSize.getWidth() - 14, doc.internal.pageSize.getHeight() - 8, { align: "right" });
            }

            let fileName = "data-pemeliharaan";
            if (monthMode === "single" && singleMonth) fileName += `_${singleMonth}`;
            if (monthMode === "range" && monthFrom && monthTo) fileName += `_${monthFrom}_sd_${monthTo}`;
            if (statusFilter !== "all") fileName += `_${statusFilter}`;
            fileName += ".pdf";
            doc.save(fileName);
        } catch (err) {
            console.error("Gagal generate PDF:", err);
        } finally {
            setIsloading(false);
        }
    };

    return (
        <div className="space-y-4">
            {/* Toolbar Filter & Pencarian — Selaras dengan Pemeliharaan Rutin */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-3 sm:p-4 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                    {/* Pencarian Kode Barang */}
                    <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
                        <Icon
                            icon="solar:magnifer-linear"
                            width={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            value={searchKodeBarangInput}
                            onChange={handleSearchKodeBarangChange}
                            onKeyDown={handleSearchKodeBarangKeyDown}
                            placeholder="Cari kode barang..."
                            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-14 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        />
                        {searchKodeBarangInput && (
                            <button
                                type="button"
                                onClick={handleClearSearchKodeBarang}
                                className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                                title="Bersihkan"
                            >
                                <Icon icon="solar:close-circle-bold" width={14} />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleSearchKodeBarangSubmit}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-[#005baa]/10 px-2 py-1 text-[11px] font-semibold text-[#005baa] hover:bg-[#005baa] hover:text-white transition"
                            title="Cari"
                        >
                            Cari
                        </button>
                    </div>

                    {/* Filter NUP */}
                    <div className="relative w-full sm:w-36">
                        <Icon
                            icon="solar:hashtag-linear"
                            width={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            type="text"
                            inputMode="numeric"
                            value={searchNupInput}
                            onChange={handleSearchNupChange}
                            onKeyDown={handleSearchNupKeyDown}
                            placeholder="Filter NUP..."
                            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-14 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        />
                        {searchNupInput && (
                            <button
                                type="button"
                                onClick={handleClearSearchNup}
                                className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                                title="Bersihkan"
                            >
                                <Icon icon="solar:close-circle-bold" width={14} />
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleSearchNupSubmit}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-[#005baa]/10 px-2 py-1 text-[11px] font-semibold text-[#005baa] hover:bg-[#005baa] hover:text-white transition"
                            title="Cari NUP"
                        >
                            Cari
                        </button>
                    </div>

                    {/* Filter Status */}
                    <select
                        value={statusFilter}
                        onChange={handleStatusFilterChange}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                    >
                        <option value="all">Semua Status</option>
                        <option value="open">Status: Open</option>
                        <option value="closed">Status: Closed</option>
                    </select>

                    {/* Filter Petugas */}
                    <select
                        value={petugasFilter}
                        onChange={handlePetugasFilterChange}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition max-w-[180px]"
                    >
                        <option value="all">Semua Petugas</option>
                        {listPetugasBmn?.map((item: any) => (
                            <option key={item.user?.id} value={item.user?.id}>
                                {item.user?.call_name || item.user?.name}
                            </option>
                        ))}
                    </select>

                    {/* Filter Bulan */}
                    <select
                        value={monthMode}
                        onChange={handleMonthModeChange}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                    >
                        <option value="none">Semua Bulan</option>
                        <option value="single">Bulan Tertentu</option>
                        <option value="range">Rentang Bulan</option>
                    </select>

                    {monthMode === "single" && (
                        <input
                            type="month"
                            value={singleMonth}
                            onChange={handleSingleMonthChange}
                            className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        />
                    )}
                    {monthMode === "range" && (
                        <div className="inline-flex items-center gap-1.5">
                            <input
                                type="month"
                                value={monthFrom}
                                onChange={handleMonthFromChange}
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                            />
                            <span className="text-[11px] font-medium text-slate-400">s/d</span>
                            <input
                                type="month"
                                value={monthTo}
                                onChange={handleMonthToChange}
                                min={monthFrom || undefined}
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 text-xs text-slate-700 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                            />
                        </div>
                    )}

                    {/* Per Halaman */}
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

                    {/* Tombol PDF */}
                    <button
                        type="button"
                        onClick={handleDownloadPdf}
                        disabled={isLoading}
                        className="ml-auto h-9 inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition"
                    >
                        <Icon
                            icon={isLoading ? "solar:refresh-circle-bold" : "solar:document-text-bold"}
                            width={15}
                            className={isLoading ? "animate-spin" : ""}
                        />
                        <span>Cetak PDF</span>
                    </button>
                </div>

                {/* Active Filter Pills */}
                {(statusFilter !== "all" || petugasFilter !== "all" || monthMode !== "none" || searchKodeBarang || searchNup) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                        <span className="text-[11px] text-slate-400 mr-1">Filter aktif:</span>
                        {statusFilter !== "all" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-[11px] font-medium text-[#005baa]">
                                Status: {statusFilter}
                                <button type="button" onClick={() => handleStatusFilterChange({ target: { value: "all" } } as any)} className="hover:text-rose-600">
                                    <Icon icon="solar:close-circle-bold" width={13} />
                                </button>
                            </span>
                        )}
                        {petugasFilter !== "all" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-[11px] font-medium text-[#005baa]">
                                Petugas: {listPetugasBmn.find(p => String(p.user?.id) === petugasFilter)?.user?.call_name || listPetugasBmn.find(p => String(p.user?.id) === petugasFilter)?.user?.name || petugasFilter}
                                <button type="button" onClick={() => handlePetugasFilterChange({ target: { value: "all" } } as any)} className="hover:text-rose-600">
                                    <Icon icon="solar:close-circle-bold" width={13} />
                                </button>
                            </span>
                        )}
                        {monthMode === "single" && singleMonth && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-[11px] font-medium text-[#005baa]">
                                Bulan: {singleMonth}
                                <button type="button" onClick={() => { setSingleMonth(""); handleMonthModeChange({ target: { value: "none" } } as any); }} className="hover:text-rose-600">
                                    <Icon icon="solar:close-circle-bold" width={13} />
                                </button>
                            </span>
                        )}
                        {monthMode === "range" && monthFrom && monthTo && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-[11px] font-medium text-[#005baa]">
                                Range: {monthFrom} s/d {monthTo}
                                <button type="button" onClick={() => handleMonthModeChange({ target: { value: "none" } } as any)} className="hover:text-rose-600">
                                    <Icon icon="solar:close-circle-bold" width={13} />
                                </button>
                            </span>
                        )}
                        {searchKodeBarang && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-[11px] font-medium text-[#005baa]">
                                Kode: {searchKodeBarang}
                                <button type="button" onClick={handleClearSearchKodeBarang} className="hover:text-rose-600">
                                    <Icon icon="solar:close-circle-bold" width={13} />
                                </button>
                            </span>
                        )}
                        {searchNup && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-[11px] font-medium text-[#005baa]">
                                NUP: {searchNup}
                                <button type="button" onClick={handleClearSearchNup} className="hover:text-rose-600">
                                    <Icon icon="solar:close-circle-bold" width={13} />
                                </button>
                            </span>
                        )}
                    </div>
                )}
            </div>

            {/* Tabel Data Pemeliharaan — Selaras dengan Pemeliharaan Rutin */}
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
                                <th className="px-3.5 py-3">PETUGAS</th>
                                <th className="px-3.5 py-3 text-center">RATING</th>
                                <th className="px-3.5 py-3 text-center">AKSI</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {localMerged?.length === 0 ? (
                                <tr>
                                    <td colSpan={11} className="py-12 text-center text-slate-400">
                                        <div className="flex flex-col items-center gap-1.5">
                                            <Icon icon="solar:inbox-line-linear" width={28} className="text-slate-300" />
                                            <span className="font-semibold text-xs">Belum ada data pemeliharaan</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                localMerged?.map((item: any, index: number) => (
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
                                        <td className="px-3.5 py-3 text-slate-600 uppercase">
                                            {item.petugas?.auth_user?.call_name || item.petugas?.auth_user?.name || (
                                                <span className="text-slate-300">-</span>
                                            )}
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
                                        <td className="px-3.5 py-3 text-center">
                                            <div className="inline-flex items-center justify-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenDetail(item.code)}
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#005baa]/40 hover:bg-blue-50/60 hover:text-[#005baa] transition cursor-pointer"
                                                >
                                                    <Icon icon="solar:eye-linear" width={15} />
                                                    <span className="hidden lg:inline">Detail</span>
                                                </button>
                                                {canCancelSubmission(item) && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTargetCode(item.code)}
                                                        title="Batalkan / Hapus pengajuan Anda"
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

                {/* Pagination Footer */}
                {dataAll?.links?.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3">
                        <span className="text-xs text-slate-500">
                            Menampilkan <strong className="text-slate-700">{localMerged?.length ?? 0}</strong>
                            {typeof dataAll?.total === "number" ? (
                                <> dari <strong className="text-slate-700">{dataAll.total}</strong> data</>
                            ) : (
                                " data"
                            )}
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                            {dataAll?.links?.map((link: any, index: number) => (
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
                                            if (statusFilter !== "all") url.searchParams.set("status", statusFilter);
                                            if (petugasFilter !== "all") url.searchParams.set("petugas_id", petugasFilter);
                                            if (searchKodeBarang.trim()) url.searchParams.set("kode_barang", searchKodeBarang.trim());
                                            if (searchNup.trim()) url.searchParams.set("nup", searchNup.trim());
                                            appendMonthParams(url, monthMode, singleMonth, monthFrom, monthTo);
                                            fetchData(url.toString());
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

            {/* Modal Konfirmasi Batalkan / Hapus Pengajuan Sendiri */}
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
