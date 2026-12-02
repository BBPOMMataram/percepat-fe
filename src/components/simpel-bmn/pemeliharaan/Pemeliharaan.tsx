"use client"

import LoadingWithoutText from "@/components/main/loading/LoadingWithoutText"
import { RootState } from "@/redux/store"
import api from "@/utils/api"
import { Icon } from "@iconify/react"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { useSelector } from "react-redux"
import ContentDisposisi from "./ContentDisposisi"
import ContentPemeliharaanAll from "./ContentPemeliharaanAll"
import ModalDetailPemeliharaan from "./detail/ModalDetailPemeliharaan"

// ─── Helpers (di luar komponen agar tidak dibuat ulang tiap render) ──────────

const fetchAuthMap = async (ids: string[]): Promise<Record<string, any>> => {
    if (ids.length === 0) return {};
    try {
        const res = await api.post(
            `${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-user-batch`,
            { ids }
        );
        return Object.fromEntries((res.data as any[]).map((u: any) => [u.id, u]));
    } catch {
        return {};
    }
};

const mergePelapor = (items: any[], authMap: Record<string, any>) =>
    items.map((item) => ({
        ...item,
        pelapor: item.pelapor
            ? { ...item.pelapor, auth_user: authMap[item.pelapor.external_user_id] ?? null }
            : null,
        petugas: item.petugas
            ? { ...item.petugas, auth_user: authMap[item.petugas.external_user_id] ?? null }
            : null,
    }));

const extractPelaporIds = (items: any[]): string[] =>
    [
        ...new Set(
            items.flatMap((item: any) => [
                item.pelapor?.external_user_id,
                item.petugas?.external_user_id,  // ← tambahkan ini
            ]).filter(Boolean)
        ),
    ];

const extractDisposisiIds = (items: any[]): string[] => {
    const ids = items.flatMap((item: any) => {
        const fromToIds =
            item.disposisi_new_pemeliharaan?.flatMap((d: any) => [
                d.from_user?.external_user_id,
                d.to_user?.external_user_id,
            ]) ?? [];
        return [...fromToIds, item.pelapor?.external_user_id ?? null];
    });
    return [...new Set(ids.filter(Boolean))];
};

const applyMergeAll = (rawData: any, authMap: Record<string, any>): any[] => {
    const items: any[] = rawData?.data ?? rawData ?? [];
    if (!Array.isArray(items) || items.length === 0) return [];
    return mergePelapor(items, authMap);
};

const applyMergeDisposisi = (rawData: any, authMap: Record<string, any>): any => {
    const items: any[] = rawData?.data ?? rawData ?? [];
    if (!Array.isArray(items) || items.length === 0) return rawData;

    const merged = items.map((item: any) => ({
        ...item,
        pelapor: item.pelapor
            ? { ...item.pelapor, auth_user: authMap[item.pelapor.external_user_id] ?? null }
            : null,
        disposisi_new_pemeliharaan:
            item.disposisi_new_pemeliharaan?.map((d: any) => ({
                ...d,
                from_user: { ...d.from_user, auth_user: authMap[d.from_user?.external_user_id] ?? null },
                to_user: { ...d.to_user, auth_user: authMap[d.to_user?.external_user_id] ?? null },
            })) ?? [],
    }));

    return rawData?.data ? { ...rawData, data: merged } : merged;
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function PemeliharaanSimpelBmn() {
    const [dataAll, setDataAll] = useState<any>(null);
    const [mergedDataAll, setMergedDataAll] = useState<any[]>([]);
    const [mergedDisposisi, setMergedDisposisi] = useState<any>(null);
    const [showModalDetailPemeliharaan, setShowModalDetailPemeliharaan] = useState(false);
    const [code, setCode] = useState<string>("");
    const [statusFilterDisposisi, setStatusFilterDisposisi] = useState<string>("all");
    const [isLoading, setIsLoading] = useState(false);
    const [jumlahDisposisi, setJumlahDisposisi] = useState(0);
    const [activeTab, setActiveTab] = useState<"pemeliharaan" | "disposisi">("pemeliharaan");

    const { user } = useSelector((state: RootState) => state.auth);
    const currentUserId = user?.id;

    const hasFetchedRef = useRef(false);

    // ─── Fetch functions ──────────────────────────────────────────────────────

    const fetchAllData = useCallback(async (status?: string) => {
        let url = `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-all`;
        if (status && status !== "all") url += `?status=${status}`;
        const res = await api.get(url);
        return res?.data ?? null;
    }, []);

    const fetchDisposisiData = useCallback(async (status?: string, perPage?: string) => {
        const params = new URLSearchParams();
        if (status && status !== "all") params.append("status", status);
        if (perPage) params.append("per_page", perPage);
        let url = `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-disposition-by-user`;
        const qs = params.toString();
        if (qs) url += `?${qs}`;
        const res = await api.get(url);
        return res?.data ?? null;
    }, []);

    const fetchJumlahDisposisi = () => {
        // Untuk badge, kita perlu menghitung total data 'open' yang ditujukan ke user ini.
        // Karena tabel menggunakan paginasi server-side, kita melakukan fetch terpisah 
        // dengan per_page yang besar atau tanpa paginasi (jika didukung backend) untuk mendapatkan angka total.
        const url = `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-disposition-by-user?status=open&per_page=100`;
        api.get(url)
            .then(res => {
                const responseData = res.data;
                const items = responseData?.data || responseData || [];

                const total = items.reduce((count: number, item: any) => {
                    const last = item.disposisi_new_pemeliharaan?.at(-1);
                    if (last?.to_user?.external_user_id === user?.id) {
                        return count + 1;
                    }
                    return count;
                }, 0);

                setJumlahDisposisi(total);
            })
            .catch(err => console.error("Gagal mengambil jumlah disposisi:", err));
    }

    // ─── Re-merge dataAll saat berubah akibat filter/pagination di child ────────
    useEffect(() => {
        if (!hasFetchedRef.current || !dataAll) return;
        const items: any[] = dataAll?.data ?? dataAll ?? [];
        if (!Array.isArray(items) || items.length === 0) { setMergedDataAll([]); return; }
        fetchAuthMap(extractPelaporIds(items)).then(authMap => {
            setMergedDataAll(applyMergeAll(dataAll, authMap));
        });
    }, [dataAll]); // eslint-disable-line react-hooks/exhaustive-deps

    // ─── Initial load — 2 fetch paralel, lalu 1x get-user-batch ─────────────

    const loadAllData = useCallback(async () => {
        if (!currentUserId) return;
        setIsLoading(true);
        try {
            const [rawAll, rawDisposisi] = await Promise.all([
                fetchAllData(),
                fetchDisposisiData(statusFilterDisposisi),
            ]);

            setDataAll(rawAll);

            const itemsAll: any[] = rawAll?.data ?? rawAll ?? [];
            const itemsDisposisi: any[] = rawDisposisi?.data ?? rawDisposisi ?? [];

            // 1x get-user-batch untuk semua data sekaligus
            const allIds = [
                ...new Set([
                    ...extractPelaporIds(itemsAll),
                    ...extractDisposisiIds(itemsDisposisi),
                ])
            ];
            const authMap = await fetchAuthMap(allIds);

            setMergedDataAll(applyMergeAll(rawAll, authMap));
            setMergedDisposisi(applyMergeDisposisi(rawDisposisi, authMap));
        } catch (err) {
            console.error("loadAllData error:", err);
        } finally {
            setIsLoading(false);
        }
    }, [currentUserId]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!currentUserId || hasFetchedRef.current) return;
        hasFetchedRef.current = true;
        loadAllData();
        fetchJumlahDisposisi()
    }, [currentUserId, loadAllData]);

    // ─── Jumlah disposisi — dihitung dari data yang sudah ada ────────────────

    // const jumlahDisposisi = useMemo(() => {
    //     const items: any[] = mergedDisposisi?.data ?? mergedDisposisi ?? [];
    //     if (!Array.isArray(items)) return 0;
    //     return items.filter((item: any) => {
    //         const last = item.disposisi_new_pemeliharaan?.at(-1);
    //         return last?.to_user?.external_user_id === currentUserId;
    //     }).length;
    // }, [mergedDisposisi, currentUserId]);

    // ─── Update disposisi setelah aksi (kirim disposisi baru, dll) ───────────

    const handleUpdateDataDisposisi = useCallback(
        async (status?: string, perPage?: string) => {
            const resolvedStatus = status ?? statusFilterDisposisi;
            setIsLoading(true);
            try {
                const rawDisposisi = await fetchDisposisiData(resolvedStatus, perPage);
                const items: any[] = rawDisposisi?.data ?? rawDisposisi ?? [];
                const authMap = await fetchAuthMap(extractDisposisiIds(items));
                setMergedDisposisi(applyMergeDisposisi(rawDisposisi, authMap));
                fetchJumlahDisposisi(); // This fetches open dispositions, so no status needed

            } catch (err) {
                console.error("handleUpdateDataDisposisi error:", err);
            } finally {
                setIsLoading(false);
            }
        },
        [statusFilterDisposisi, fetchDisposisiData]
    );

    // ─── Modal ────────────────────────────────────────────────────────────────

    const handleOpenDetail = useCallback((code: string) => {
        setCode(code);
        setShowModalDetailPemeliharaan(true);
    }, []);

    // ─── Render ───────────────────────────────────────────────────────────────

    const totalPemeliharaan = dataAll?.total ?? mergedDataAll?.length ?? 0;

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
                            <span className="text-[11px] font-mono text-blue-100/80">
                                Total Laporan: {totalPemeliharaan}
                            </span>
                        </div>
                        <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                            PEMELIHARAAN &amp; DISPOSISI BMN
                        </h1>
                        <p className="text-xs sm:text-sm text-blue-100/85 max-w-2xl">
                            Pantau laporan kerusakan, tindak lanjut disposisi, serta riwayat perbaikan barang milik negara dan non-BMN secara terpadu.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            href="/simpel-bmn/pemeliharaan/form"
                            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#005baa] shadow-sm hover:bg-blue-50 active:scale-[0.99] transition"
                        >
                            <Icon icon="solar:add-circle-bold" width={18} />
                            <span>Buat Laporan Baru</span>
                        </Link>
                    </div>
                </div>
            </div>

            {/* Tab Navigasi Modern */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-2xs">
                    <button
                        type="button"
                        onClick={() => setActiveTab("pemeliharaan")}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                            activeTab === "pemeliharaan"
                                ? "bg-[#005baa] text-white shadow-xs"
                                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                    >
                        <Icon icon="solar:clipboard-list-bold" width={16} />
                        <span>Pemeliharaan</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab("disposisi")}
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                            activeTab === "disposisi"
                                ? "bg-[#005baa] text-white shadow-xs"
                                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                    >
                        <Icon icon="solar:clipboard-check-bold" width={16} />
                        <span>Disposisi</span>
                        {jumlahDisposisi > 0 && (
                            <span
                                className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold animate-pulse ${
                                    activeTab === "disposisi"
                                        ? "bg-rose-400 text-white"
                                        : "bg-rose-500 text-white"
                                }`}
                            >
                                {jumlahDisposisi}
                            </span>
                        )}
                    </button>
                </div>
            </div>

            {/* Konten Tab */}
            <div className="relative">
                {isLoading && (
                    <div className="absolute inset-0 z-20 rounded-2xl bg-white/60 backdrop-blur-[1px] flex items-center justify-center">
                        <LoadingWithoutText />
                    </div>
                )}

                {activeTab === "pemeliharaan" ? (
                    <ContentPemeliharaanAll
                        dataAll={dataAll}
                        mergedDataAll={mergedDataAll}
                        handleOpenDetail={handleOpenDetail}
                        setDataAll={setDataAll}
                        isLoading={isLoading}
                        setIsloading={setIsLoading}
                    />
                ) : (
                    <ContentDisposisi
                        dataDisposisi={mergedDisposisi}
                        setDataDisposisi={setMergedDisposisi}
                        handleOpenDetail={handleOpenDetail}
                        updateDataDisposisi={handleUpdateDataDisposisi}
                        isLoading={isLoading}
                        setIsloading={setIsLoading}
                        statusFilter={statusFilterDisposisi}
                        setStatusFilter={setStatusFilterDisposisi}
                    />
                )}
            </div>

            <ModalDetailPemeliharaan
                show={showModalDetailPemeliharaan}
                onClose={() => setShowModalDetailPemeliharaan(false)}
                code={code}
                updateDataDisposisi={handleUpdateDataDisposisi}
            />
        </div>
    );
}
