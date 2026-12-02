"use client"

import LoadingWithoutText from "@/components/main/loading/LoadingWithoutText"
import { RootState } from "@/redux/store"
import api from "@/utils/api"
import { Icon } from "@iconify/react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { useSelector } from "react-redux"
import ContentDisposisi from "./ContentDisposisi"
import ModalDetailPemeliharaan from "./detail/ModalDetailPemeliharaan"

export default function PemeliharaanDisposisiSimpelBmn() {
    const [dataAll, setDataAll] = useState<any>(null)
    const [mergedDataAll, setMergedDataAll] = useState<any[]>([])
    const [dataAnda, setDataAnda] = useState<any>(null)
    const [mergedDataAnda, setMergedDataAnda] = useState<any[]>([])
    const [showModalDetailPemeliharaan, setShowModalDetailPemeliharaan] = useState(false);
    const [code, setCode] = useState<string>("");
    const [listDisposisi, setListDisposisi] = useState<any[]>([]);
    const [mergedDisposisi, setMergedDisposisi] = useState<any>(null);
    const [jumlahDisposisi, setJumlahDisposisi] = useState(0);
    const [statusFilterAnda, setStatusFilterAnda] = useState<string>("all"); // New state for Pemeliharaan Anda
    const [statusFilterDisposisi, setStatusFilterDisposisi] = useState<string>("all"); // New state for Disposisi
    const [isLoading, setIsLoading] = useState(false);
    const { user } = useSelector((state: RootState) => state.auth);
    const currentUserId = user?.id

    const fetchAllData = (status?: string) => {
        setIsLoading(true);
        let url = `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-all`;
        if (status && status !== "all") {
            url += `?status=${status}`;
        }
        api.get(url)
            .then(resAllData => {
                // Store the full response object (not just the data array)
                // This includes pagination info like links, current_page, per_page, etc.
                setDataAll(resAllData?.data);
                setIsLoading(false);
            })
            .catch(err => {
                console.error(err)
                setIsLoading(false);
            })
    }

    const fetchAndaData = (status?: string, perPage?: string) => {
        if (!currentUserId) return;
        setIsLoading(true);
        let url = `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-by-user`;
        const params = new URLSearchParams();
        if (status && status !== "all") params.append('status', status);
        if (perPage) params.append('per_page', perPage);

        const queryString = params.toString();
        if (queryString) url += `?${queryString}`;

        api.get(url)
            .then(res => {
                setDataAnda(res.data);
                setIsLoading(false);
            })
            .catch(() => setIsLoading(false));
    }

    const fetchDispositionData = (status?: string, perPage?: string) => {
        setIsLoading(true);
        let url = `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-disposition-by-user`;
        const params = new URLSearchParams();
        if (status && status !== "all") params.append('status', status);
        if (perPage) params.append('per_page', perPage);

        const queryString = params.toString();
        if (queryString) url += `?${queryString}`;

        api.get(url)
            .then(resDisposisi => {
                const responseData = resDisposisi?.data;
                // Ambil array item baik dari objek paginasi (.data) atau array langsung
                const disposisiItems = responseData?.data || responseData || [];
                // setListDisposisi(disposisiItems); // This state is not used directly for rendering, mergedDisposisi is.

                // Merge user data
                if (!Array.isArray(disposisiItems) || disposisiItems.length === 0) {
                    setMergedDisposisi(responseData);
                    setIsLoading(false);
                    return;
                }

                // 1. Kumpulkan semua external_user_id (disposisi + pelapor)
                const ids = disposisiItems.flatMap((item: any) => {
                    const fromToIds =
                        item.disposisi_new_pemeliharaan?.flatMap((d: any) => [
                            d.from_user?.external_user_id,
                            d.to_user?.external_user_id
                        ]) || [];

                    const pelaporId = item.pelapor?.external_user_id || null;

                    return [...fromToIds, pelaporId];
                })
                    .filter(Boolean)
                    .filter((v, i, arr) => arr.indexOf(v) === i); // unique

                if (ids.length === 0) {
                    setMergedDisposisi(responseData);
                    setIsLoading(false);
                    return;
                }

                // 2. Fetch batch user
                api.post(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-user-batch`, { ids })
                    .then(res => {
                        const authUsers = res.data;

                        const authMap: Record<string, any> = {};
                        authUsers.forEach((u: any) => authMap[u.id] = u);

                        // 3. Merge disposisi + pelapor
                        const merged = disposisiItems.map((item: any) => ({
                            ...item,

                            // Merge pelapor
                            pelapor: item.pelapor
                                ? {
                                    ...item.pelapor,
                                    auth_user: authMap[item.pelapor.external_user_id] || null
                                }
                                : null,

                            // Merge disposisi
                            disposisi_new_pemeliharaan: item.disposisi_new_pemeliharaan?.map((d: any) => ({
                                ...d,
                                from_user: {
                                    ...d.from_user,
                                    auth_user: authMap[d.from_user?.external_user_id] || null,
                                },
                                to_user: {
                                    ...d.to_user,
                                    auth_user: authMap[d.to_user?.external_user_id] || null,
                                },
                            })) || []
                        }));

                        // Kembalikan struktur data semula (objek paginasi atau array)
                        if (responseData?.data) {
                            setMergedDisposisi({
                                ...responseData,
                                data: merged
                            });
                        } else {
                            setMergedDisposisi(merged);
                        }
                        setIsLoading(false);
                    })
                    .catch(err => {
                        console.log(err);
                        setMergedDisposisi(responseData);
                        setIsLoading(false);
                    });
            })
            .catch(err => {
                console.error(err)
                setIsLoading(false);
            })
    }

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

    const handleUpdateDataDisposisi = (status?: string, perPage?: string) => {
        fetchDispositionData(status ?? statusFilterDisposisi, perPage); // Use passed status or current state
        fetchJumlahDisposisi(); // This fetches open dispositions, so no status needed
    }

    useEffect(() => {
        fetchAllData();
        fetchDispositionData(statusFilterDisposisi); // Pass initial status filter
    }, [currentUserId])

    useEffect(() => {
        if (user?.id) {
            fetchJumlahDisposisi()
            fetchAndaData(statusFilterAnda); // Pass initial status filter
        }
    }, [user?.id])

    // get user auth untuk pelapor
    useEffect(() => {
        const items = dataAll?.data || dataAll;
        if (!Array.isArray(items)) return;

        // ambil semua external_user_id pelapor
        const ids = [...new Set(
            items
                .map((item: any) => item.pelapor?.external_user_id)
                .filter(Boolean)
        )];

        if (ids.length === 0) {
            setMergedDataAll(items);
            return;
        }

        api.post(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-user-batch`, { ids })
            .then(res => {
                const authMap = Object.fromEntries(
                    res.data.map((u: any) => [u.id, u])
                );

                setMergedDataAll(
                    items.map((item: any) => ({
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
            .catch(() => setMergedDataAll(items));
    }, [dataAll]);

    // Merge user auth untuk data "Anda"
    useEffect(() => {
        const items = dataAnda?.data || dataAnda;
        if (!Array.isArray(items)) return;

        const ids = [...new Set(
            items
                .map((item: any) => item.pelapor?.external_user_id)
                .filter(Boolean)
        )];

        if (ids.length === 0) {
            setMergedDataAnda(items);
            return;
        }

        api.post(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-user-batch`, { ids })
            .then(res => {
                const authMap = Object.fromEntries(
                    res.data.map((u: any) => [u.id, u])
                );

                setMergedDataAnda(
                    items.map((item: any) => ({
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
            .catch(() => setMergedDataAnda(items));
    }, [dataAnda]);

    const handleOpenDetail = (code: string) => {
        setCode(code);
        setShowModalDetailPemeliharaan(true);
    }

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
                            {jumlahDisposisi > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/90 px-2.5 py-0.5 text-[11px] font-bold text-white animate-pulse">
                                    {jumlahDisposisi} Menunggu Tindak Lanjut
                                </span>
                            )}
                        </div>
                        <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                            DISPOSISI PEMELIHARAAN
                        </h1>
                        <p className="text-xs sm:text-sm text-blue-100/85 max-w-2xl">
                            Daftar disposisi pemeliharaan yang ditujukan kepada Anda untuk ditindaklanjuti atau dipantau.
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

            <div className="relative">
                {isLoading && (
                    <div className="absolute inset-0 z-20 rounded-2xl bg-white/60 backdrop-blur-[1px] flex items-center justify-center">
                        <LoadingWithoutText />
                    </div>
                )}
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
            </div>

            <ModalDetailPemeliharaan
                show={showModalDetailPemeliharaan}
                onClose={() => setShowModalDetailPemeliharaan(false)}
                code={code}
                updateDataDisposisi={handleUpdateDataDisposisi}
            />
        </div>
    )
}