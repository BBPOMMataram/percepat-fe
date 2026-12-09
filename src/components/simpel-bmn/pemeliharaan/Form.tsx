"use client";
import { showAlert } from "@/features/alertSlice";
import { AppDispatch, RootState } from "@/redux/store";
import api from "@/utils/api";
import { Icon } from "@iconify/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import FormNonBmn from "./FormNonBmn";
import { ModalWebcamInputBarang } from "./ModalWebcamInputBarang";
import QRScannerModal from "./QRScannerModal";

export default function FormPemeliharaanSimpelBmn() {
    const [kodeBarang, setKodeBarang] = useState("");
    const [nup, setNup] = useState("");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearchingBarang, setIsSearchingBarang] = useState(false);
    const [showSearchDropdown, setShowSearchDropdown] = useState(false);
    const searchContainerRef = useRef<HTMLDivElement>(null);
    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [listBarang, setListBarang] = useState<any>([]);
    const [openScanner, setOpenScanner] = useState(false);
    const { user } = useSelector((state: RootState) => state.auth);
    const [tipeBarang, setTipeBarang] = useState("non-lab");
    const [kaTu, setKaTu] = useState<any>({});
    const [listKaTimPengujian, setListKaTimPengujian] = useState<any[]>([]);
    const [kaTimPengujianId, setKaTimPengujianId] = useState<any>("");
    const [listKaTim, setListKaTim] = useState<any[]>([]);
    const [kaTimId, setKaTimId] = useState<any>("");
    const [note, setNote] = useState<string>("");
    const [webcamIndex, setWebcamIndex] = useState<number | null>(null);
    const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    const dispatch = useDispatch<AppDispatch>();
    const handleInputQrCode = () => setOpenScanner(true);
    const router = useRouter();

    const listTipeBarang = [
        'lab', 'non-lab', 'non-bmn'
    ];

    const getKaTu = () => {
        api(
            `${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-katu`
        ).then((res) => {
            setKaTu(res.data);
        })
    }

    const getKaTimPengujian = () => {
        api(
            `${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-katim-pengujian`
        ).then((res) => {
            setListKaTimPengujian(res.data);
        })
    }

    const getKaTim = () => {
        api(
            `${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-katim`
        ).then((res) => {
            setListKaTim(res.data);
        })
    }

    useEffect(() => {
        getKaTu();

        if (tipeBarang === 'lab') {
            getKaTimPengujian();
        } else {
            getKaTim();
        }
    }, [tipeBarang]);

    // Tutup dropdown pencarian barang jika klik di luar area
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
                setShowSearchDropdown(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Pencarian barang BMN berdasarkan nama, kode, atau NUP (debounce)
    useEffect(() => {
        if (!showSearchDropdown) return;
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

        searchTimerRef.current = setTimeout(() => {
            setIsSearchingBarang(true);
            api.get(`${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-barang-all`, {
                params: {
                    per_page: 20,
                    kode_or_name: kodeBarang.trim(),
                    nup: nup.trim(),
                },
            })
                .then((res) => {
                    const rows = res.data?.data ?? res.data ?? [];
                    setSearchResults(Array.isArray(rows) ? rows : []);
                })
                .catch(() => setSearchResults([]))
                .finally(() => setIsSearchingBarang(false));
        }, 300);

        return () => {
            if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        };
    }, [kodeBarang, nup, showSearchDropdown]);

    const handleSelectBarangFromSearch = (data: any) => {
        if (listBarang.some((b: any) => String(b.kode) === String(data.kode) && String(b.nup) === String(data.nup))) {
            dispatch(showAlert({ type: "error", message: "Barang sudah ada dalam daftar", description: `${data.nama} (${data.kode} / NUP ${data.nup}) sudah ditambahkan.` }));
            return;
        }
        setListBarang((prev: any[]) => [
            ...prev,
            {
                id: data.id,
                kode: data.kode,
                nup: data.nup,
                nama: data.nama,
                merk: data.merk,
                keluhan: "",
            },
        ]);
        setKodeBarang("");
        setNup("");
        setShowSearchDropdown(false);
    };

    // UNTUK SCAN QR CODE
    const handleScanQrCode = (value: string) => {
        api
            .post(
                `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-barang-by-qrcode`,
                { text: value }
            )
            .then((res) => {
                const data = res.data;

                // CEK APAKAH DATA TIDAK KOSONG ATAU BUKAN OBJECT
                if (data && typeof data === 'object' && Object.keys(data).length > 0) {
                    if (listBarang.some((b: any) => b.kode === data.kode && b.nup === data.nup)) {
                        dispatch(showAlert({ type: "error", message: "Barang ini sudah ada dalam daftar", description: "Barang ini sudah ada dalam daftar" }));
                        return;
                    }

                    setListBarang([
                        ...listBarang,
                        {
                            id: data.id,
                            kode: data.kode,
                            nup: data.nup,
                            nama: data.nama,
                            merk: data.merk,
                            keluhan: "",
                        },
                    ]);

                    setKodeBarang("");
                    setNup("");
                } else {
                    dispatch(showAlert({ type: "error", message: "Barang tidak ditemukan", description: "Barang tidak ditemukan" }));
                }
            })
            .catch((err) => {
                dispatch(showAlert({ type: "error", message: err?.response?.data?.message, description: err.response?.data?.message || "No Message from Backend" }));
                console.log(err);
            });
    };

    // UNTUK INPUT MANUAL KODE BARANG DAN NUP
    const handleInput = () => {
        api
            .post(
                `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-barang-by-kode-nup`,
                { kode: kodeBarang, nup: nup }
            )
            .then((res) => {
                const data = res.data;
                // CEK APAKAH DATA TIDAK KOSONG ATAU BUKAN OBJECT
                if (data && typeof data === 'object' && Object.keys(data).length > 0) {
                    if (listBarang.some((b: any) => b.kode === data.kode && b.nup === data.nup)) {
                        dispatch(showAlert({ type: "error", message: "Barang ini sudah ada dalam daftar", description: "Barang ini sudah ada dalam daftar" }));
                        return;
                    }

                    setListBarang([
                        ...listBarang,
                        {
                            id: data.id,
                            kode: data.kode,
                            nup: data.nup,
                            nama: data.nama,
                            merk: data.merk,
                            keluhan: "",
                        },
                    ]);

                    setKodeBarang("");
                    setNup("");
                } else {
                    dispatch(showAlert({ type: "error", message: "Barang tidak ditemukan", description: "Barang tidak ditemukan" }));
                }
            })
            .catch((err) => {
                dispatch(showAlert({ type: "error", message: "Gagal mengambil data barang", description: "Gagal mengambil data barang" }));
                console.error(err);
            });
    };

    const updateKeluhan = (i: number, value: string) => {
        const salin = [...listBarang];
        salin[i].keluhan = value;
        setListBarang(salin);
    };

    const updateBukti = (index: number, file: File | null) => {
        setListBarang((prev: any) => {
            const clone = [...prev];
            if (clone[index]?.buktiPreview) {
                URL.revokeObjectURL(clone[index].buktiPreview);
            }
            clone[index] = {
                ...clone[index],
                bukti: file,
                buktiPreview: file ? URL.createObjectURL(file) : null,
            };
            return clone;
        });
    };

    const removeItem = (i: number) => {
        if (listBarang[i]?.buktiPreview) {
            URL.revokeObjectURL(listBarang[i].buktiPreview);
        }
        setListBarang(listBarang.filter((_: any, idx: number) => idx !== i));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (tipeBarang === 'lab' && !kaTimPengujianId) {
            dispatch(showAlert({ type: "error", message: "Silakan pilih Katim Pengujian terlebih dahulu.", description: "Silakan pilih Katim Pengujian terlebih dahulu." }));
            return;
        }

        if (tipeBarang !== 'lab' && user?.employee?.fungsi_id !== 1 && user?.employee?.group_jabatan?.id !== 3 && !kaTimId) {
            dispatch(showAlert({ type: "error", message: "Silakan pilih Katim terlebih dahulu.", description: "Silakan pilih Katim terlebih dahulu." }));
            return;
        }

        if (listBarang.length === 0) {
            dispatch(showAlert({ type: "error", message: "Belum ada barang yang diajukan.", description: "Belum ada barang yang diajukan." }));
            return;
        }

        const adaKosong = listBarang.some((item: any) => {
            return !item.keluhan || item.keluhan.trim() === "";
        });

        if (adaKosong) {
            const itemKosong = listBarang.find((item: any) => !item.keluhan || item.keluhan.trim() === "");
            const msg = `Keluhan untuk barang ${itemKosong.nama} (Kode: ${itemKosong.kode}, NUP: ${itemKosong.nup}) belum diisi.`;
            dispatch(showAlert({ type: "error", message: msg, description: msg }));
            return;
        }

        setIsSubmitting(true);
        let disposisiToId = null;

        // JIKA BUKAN BARANG LAB MAKA DISPO KE KATIM (UNTUK SELAIN TU) ATAU KATU (UNTUK TU ATAU KATIM SENDIRI)
        // JIKA BARANG LAB MAKA DISPO KE KATIM PENGUJIAN
        if (tipeBarang !== 'lab') {
            if (user?.employee?.fungsi_id !== 1 && user?.employee?.group_jabatan?.id !== 3) {
                disposisiToId = kaTimId;
            } else {
                disposisiToId = kaTu?.user_id;
            }
        } else {
            disposisiToId = kaTimPengujianId;
        }
        const payloadListBarang = listBarang.map(({ buktiPreview, ...rest }: any) => rest);
        api.post(
            `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/store-new-pemeliharaan`,
            {
                tipeBarang,
                listBarang: payloadListBarang,
                note,
                fungsiId: user?.employee?.fungsi_id,
                disposisiToId,
            },
            {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            }
        ).then((res) => {
            dispatch(showAlert({ type: "success", message: res.data.message || "Berhasil mengajukan pemeliharaan BMN", description: res.data.message || "Berhasil mengajukan pemeliharaan BMN" }));
            setListBarang([]);
            router.push('/simpel-bmn/pemeliharaan');
            setIsSubmitting(false);
        }).catch((err) => {
            dispatch(showAlert({ type: "error", message: err?.response?.data?.message, description: err.response?.data?.message || "No Message from Backend" }));
            console.log(err);
            setIsSubmitting(false);
        });
    };

    return (
        <div className="mx-auto max-w-5xl space-y-4 sm:space-y-5">
            {/* Tombol Kembali */}
            <div className="flex items-center justify-between gap-2">
                <Link
                    href="/simpel-bmn/pemeliharaan"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:border-[#005baa]/40 hover:bg-blue-50/60 hover:text-[#005baa] transition"
                >
                    <Icon icon="solar:arrow-left-linear" width={16} />
                    <span>Kembali ke Pemeliharaan</span>
                </Link>
            </div>

            {/* Hero Banner — Selaras dengan Tema SIMPEL BMN */}
            <div className="relative rounded-2xl bg-gradient-to-r from-[#072448] via-[#0b3c68] to-[#005baa] p-4 sm:p-6 text-white shadow-md">
                <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                    <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-blue-400/10 blur-2xl" />
                    <div className="absolute right-24 bottom-0 h-40 w-40 rounded-full bg-sky-300/10 blur-xl" />
                </div>

                <div className="relative space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200 border border-emerald-300/30">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                        SIMPEL BMN
                    </span>
                    <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                        FORM PENGAJUAN PEMELIHARAAN BMN
                    </h1>
                    <p className="text-xs sm:text-sm text-blue-100/85 max-w-2xl">
                        Lengkapi kategori barang, pilih verifikator, lalu tambahkan aset yang memerlukan pemeliharaan beserta keluhan dan bukti foto.
                    </p>
                </div>
            </div>

            {/* Bagian 1: Kategori Barang & Verifikator */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#005baa]">
                        <Icon icon="solar:settings-minimalistic-bold" width={16} />
                    </div>
                    <h2 className="text-sm font-bold text-slate-800">Kategori &amp; Verifikator</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Tipe Barang <span className="text-rose-500">*</span>
                        </label>
                        <select
                            name="role_id"
                            value={tipeBarang}
                            onChange={(e) => setTipeBarang(e.target.value)}
                            required
                            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs sm:text-sm text-slate-800 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        >
                            {listTipeBarang.map((tipe, index) => {
                                let labelTipeBarang = "";
                                switch (tipe) {
                                    case "lab":
                                        labelTipeBarang = "BMN (ALAT LAB)";
                                        break;
                                    case "non-lab":
                                        labelTipeBarang = "BMN (NON ALAT LAB)";
                                        break;
                                    case "non-bmn":
                                        labelTipeBarang = "NON BMN";
                                        break;
                                    default:
                                        labelTipeBarang = tipe.toUpperCase();
                                }
                                return (
                                    <option key={index} value={tipe}>
                                        {labelTipeBarang}
                                    </option>
                                );
                            })}
                        </select>
                    </div>

                    {tipeBarang === "lab" ? (
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Katim Pengujian <span className="text-rose-500">*</span>
                            </label>
                            <select
                                name="katim_pengujian_id"
                                value={kaTimPengujianId}
                                onChange={(e) => setKaTimPengujianId(e.target.value)}
                                required
                                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs sm:text-sm text-slate-800 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                            >
                                <option value="">-- Pilih Katim Pengujian --</option>
                                {listKaTimPengujian.map((kaTimPengujian, index) => (
                                    <option key={index} value={kaTimPengujian?.user_id}>
                                        {kaTimPengujian?.user?.name || kaTimPengujian?.name || "-"}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : user?.employee?.fungsi_id !== 1 && user?.employee?.group_jabatan?.id !== 3 ? (
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Ketua Tim (Katim) <span className="text-rose-500">*</span>
                            </label>
                            <select
                                name="katim_id"
                                value={kaTimId}
                                onChange={(e) => setKaTimId(e.target.value)}
                                required
                                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs sm:text-sm text-slate-800 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                            >
                                <option value="">-- Pilih Katim --</option>
                                {listKaTim.map((kaTim, index) => (
                                    <option key={index} value={kaTim?.user_id}>
                                        {kaTim?.user?.name || kaTim?.name || "-"}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : null}
                </div>
            </div>

            {tipeBarang !== "non-bmn" ? (
                <>
                    {/* Bagian 2: Tambah Barang BMN */}
                    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#005baa]">
                                    <Icon icon="solar:box-minimalistic-bold" width={16} />
                                </div>
                                <h2 className="text-sm font-bold text-slate-800">Tambah Aset BMN</h2>
                            </div>
                            <span className="text-[11px] text-slate-400">
                                Cari nama/kode barang, input manual, atau scan QR Code
                            </span>
                        </div>

                        <div className="flex flex-col md:flex-row gap-2.5" ref={searchContainerRef}>
                            <div className="relative flex flex-1 gap-2">
                                <div className="relative flex-1">
                                    <Icon
                                        icon="solar:magnifer-linear"
                                        width={15}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        type="text"
                                        value={kodeBarang}
                                        onFocus={() => setShowSearchDropdown(true)}
                                        onChange={(e) => {
                                            setKodeBarang(e.target.value);
                                            setShowSearchDropdown(true);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                handleInput();
                                            } else if (e.key === "Escape") {
                                                setShowSearchDropdown(false);
                                            }
                                        }}
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-9 pr-8 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                        placeholder="Cari nama barang atau kode barang..."
                                        autoFocus
                                    />
                                    {kodeBarang && (
                                        <button
                                            type="button"
                                            onClick={() => setKodeBarang("")}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                            title="Bersihkan"
                                        >
                                            <Icon icon="solar:close-circle-bold" width={14} />
                                        </button>
                                    )}
                                </div>

                                <div className="relative w-28">
                                    <Icon
                                        icon="solar:hashtag-linear"
                                        width={14}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        placeholder="NUP"
                                        maxLength={4}
                                        type="number"
                                        value={nup}
                                        onFocus={() => setShowSearchDropdown(true)}
                                        onChange={(e) => {
                                            setNup(e.target.value);
                                            setShowSearchDropdown(true);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                handleInput();
                                            } else if (e.key === "Escape") {
                                                setShowSearchDropdown(false);
                                            }
                                        }}
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                    />
                                </div>

                                <button
                                    type="button"
                                    onClick={handleInput}
                                    className="h-10 inline-flex items-center gap-1.5 rounded-xl bg-[#005baa] px-4 text-xs sm:text-sm font-semibold text-white shadow-2xs hover:bg-[#00448a] active:scale-[0.99] transition shrink-0"
                                >
                                    <Icon icon="solar:add-circle-bold" width={16} />
                                    <span>Tambah</span>
                                </button>

                                {/* Dropdown Hasil Pencarian Nama / Kode / NUP Barang */}
                                {showSearchDropdown && (
                                    <div className="absolute left-0 right-0 top-12 z-30 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                                        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-3 py-2 text-[11px] font-semibold text-slate-500">
                                            <span>Pilih Barang dari Master BMN</span>
                                            <button
                                                type="button"
                                                onClick={() => setShowSearchDropdown(false)}
                                                className="text-slate-400 hover:text-slate-600"
                                            >
                                                Tutup
                                            </button>
                                        </div>
                                        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                                            {isSearchingBarang ? (
                                                <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-400">
                                                    <Icon icon="solar:refresh-circle-bold" width={16} className="animate-spin text-[#005baa]" />
                                                    <span>Mencari data barang...</span>
                                                </div>
                                            ) : searchResults.length === 0 ? (
                                                <div className="py-6 text-center text-xs text-slate-400">
                                                    Barang tidak ditemukan. Coba kata kunci nama, kode, atau NUP lain.
                                                </div>
                                            ) : (
                                                searchResults.map((b: any) => {
                                                    const alreadyAdded = listBarang.some(
                                                        (it: any) => String(it.kode) === String(b.kode) && String(it.nup) === String(b.nup)
                                                    );
                                                    return (
                                                        <button
                                                            key={b.id}
                                                            type="button"
                                                            disabled={alreadyAdded}
                                                            onClick={() => handleSelectBarangFromSearch(b)}
                                                            className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition ${
                                                                alreadyAdded
                                                                    ? "bg-slate-50/80 opacity-60 cursor-not-allowed"
                                                                    : "hover:bg-blue-50/60"
                                                            }`}
                                                        >
                                                            <div className="min-w-0 flex-1 space-y-0.5">
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <span className="inline-flex rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#005baa] border border-blue-100">
                                                                        {b.kode} / NUP {b.nup}
                                                                    </span>
                                                                    <span className="text-xs font-bold text-slate-800 truncate">
                                                                        {b.nama}
                                                                    </span>
                                                                </div>
                                                                <div className="text-[11px] text-slate-500 truncate">
                                                                    {[b.merk, b.tipe, b.lokasi].filter(Boolean).join(" • ") || "-"}
                                                                </div>
                                                            </div>
                                                            <div className="shrink-0">
                                                                {alreadyAdded ? (
                                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                                                                        <Icon icon="solar:check-circle-bold" width={12} />
                                                                        Ditambahkan
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#005baa]/10 px-2.5 py-1 text-[11px] font-semibold text-[#005baa]">
                                                                        + Pilih
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </button>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={handleInputQrCode}
                                className="h-10 inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-xs sm:text-sm font-semibold text-emerald-700 hover:bg-emerald-100 active:scale-[0.99] transition shrink-0"
                            >
                                <Icon icon="solar:qr-code-bold" width={17} />
                                <span>Scan QR Code BMN</span>
                            </button>

                            <QRScannerModal
                                open={openScanner}
                                onClose={() => setOpenScanner(false)}
                                onScan={handleScanQrCode}
                            />
                        </div>
                    </div>

                    {/* Bagian 3: Daftar Barang Diajukan */}
                    {listBarang.length > 0 && (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
                                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                                    <h2 className="text-sm font-bold text-slate-800">
                                        Daftar Barang Diajukan ({listBarang.length})
                                    </h2>
                                    <span className="text-[11px] text-slate-400">
                                        Isi keluhan dan unggah bukti foto kerusakan
                                    </span>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-700 font-semibold text-[11px] uppercase tracking-wider">
                                                <th className="px-4 py-3 whitespace-nowrap">KODE / NUP</th>
                                                <th className="px-4 py-3 min-w-[180px]">NAMA BARANG</th>
                                                <th className="px-4 py-3 min-w-[210px]">KELUHAN <span className="text-rose-500">*</span></th>
                                                <th className="px-4 py-3 min-w-[220px]">BUKTI FOTO</th>
                                                <th className="px-3 py-3 text-center w-14">AKSI</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-slate-700">
                                            {listBarang.map((item: any, i: number) => (
                                                <tr key={i} className="hover:bg-slate-50/60 transition-colors">
                                                    <td className="px-4 py-3 align-top whitespace-nowrap">
                                                        <span className="inline-flex rounded-md bg-blue-50/80 px-2 py-0.5 text-[11px] font-mono font-semibold text-[#005baa] border border-blue-100">
                                                            {item.kode} / {item.nup}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 align-top">
                                                        <div className="font-semibold text-slate-900">{item.nama}</div>
                                                        {item.merk && (
                                                            <div className="text-[11px] text-slate-400 mt-0.5">{item.merk}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 align-top">
                                                        <input
                                                            type="text"
                                                            placeholder="Jelaskan keluhan/kerusakan..."
                                                            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                                            value={item.keluhan}
                                                            onChange={(e) => updateKeluhan(i, e.target.value)}
                                                        />
                                                    </td>
                                                    <td className="px-4 py-3 align-top">
                                                        <div className="space-y-2">
                                                            {/* Preview Foto Bukti */}
                                                            {item.buktiPreview && (
                                                                <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setPreviewImage({
                                                                                url: item.buktiPreview,
                                                                                title: `${item.nama} (${item.kode} / NUP ${item.nup})`,
                                                                            })
                                                                        }
                                                                        className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white group"
                                                                        title="Klik untuk memperbesar foto"
                                                                    >
                                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                        <img
                                                                            src={item.buktiPreview}
                                                                            alt={`Bukti ${item.nama}`}
                                                                            className="h-full w-full object-cover group-hover:scale-105 transition"
                                                                        />
                                                                    </button>
                                                                    <div className="min-w-0 flex-1">
                                                                        <p className="truncate text-[11px] font-semibold text-emerald-800">
                                                                            {item.bukti?.name || "Foto bukti terunggah"}
                                                                        </p>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setPreviewImage({
                                                                                    url: item.buktiPreview,
                                                                                    title: `${item.nama} (${item.kode} / NUP ${item.nup})`,
                                                                                })
                                                                            }
                                                                            className="text-[10px] font-medium text-[#005baa] hover:underline"
                                                                        >
                                                                            Lihat foto
                                                                        </button>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => updateBukti(i, null)}
                                                                        className="p-1 text-slate-400 hover:text-rose-600 transition"
                                                                        title="Hapus foto"
                                                                    >
                                                                        <Icon icon="solar:close-circle-bold" width={16} />
                                                                    </button>
                                                                </div>
                                                            )}

                                                            {/* Tombol Upload File & Kamera */}
                                                            <div className="flex items-center gap-1.5">
                                                                <label className="h-8 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#005baa]/40 hover:bg-blue-50/60 hover:text-[#005baa] transition">
                                                                    <Icon icon="solar:upload-minimalistic-linear" width={14} />
                                                                    <span>{item.buktiPreview ? "Ganti File" : "Pilih Foto"}</span>
                                                                    <input
                                                                        type="file"
                                                                        accept="image/*"
                                                                        className="hidden"
                                                                        onChange={(e) => {
                                                                            const selectedFile = e.target.files?.[0] || null;
                                                                            if (selectedFile) {
                                                                                updateBukti(i, selectedFile);
                                                                            }
                                                                            e.target.value = "";
                                                                        }}
                                                                    />
                                                                </label>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => setWebcamIndex(i)}
                                                                    className="h-8 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#005baa]/40 hover:bg-blue-50/60 hover:text-[#005baa] transition"
                                                                    title="Ambil foto dari kamera"
                                                                >
                                                                    <Icon icon="solar:camera-linear" width={14} />
                                                                    <span>Kamera</span>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 align-top text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => removeItem(i)}
                                                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200/80 bg-rose-50/70 text-rose-600 hover:bg-rose-100 transition"
                                                            title="Hapus barang"
                                                        >
                                                            <Icon icon="solar:trash-bin-trash-bold" width={15} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Bagian 4: Catatan & Submit */}
                            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Catatan Tambahan (Opsional)
                                    </label>
                                    <textarea
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition min-h-[84px]"
                                        placeholder="Tuliskan catatan tambahan jika diperlukan..."
                                        value={note}
                                        onChange={(e) => setNote(e.target.value)}
                                    />
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="h-10 inline-flex items-center gap-2 rounded-xl bg-[#005baa] px-5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#00448a] active:scale-[0.99] disabled:opacity-50 transition"
                                    >
                                        <Icon
                                            icon={isSubmitting ? "solar:refresh-circle-bold" : "solar:plain-bold"}
                                            width={16}
                                            className={isSubmitting ? "animate-spin" : ""}
                                        />
                                        <span>{isSubmitting ? "Mengirim Pengajuan..." : "Ajukan Pemeliharaan"}</span>
                                    </button>
                                </div>
                            </div>
                        </form>
                    )}
                </>
            ) : (
                // KaTimId dikirim untuk validasi di FormNonBmn
                <FormNonBmn user={user} kaTu={kaTu} kaTimId={kaTimId} />
            )}

            {webcamIndex !== null && (
                <ModalWebcamInputBarang
                    index={webcamIndex}
                    updateBukti={updateBukti}
                    onClose={() => setWebcamIndex(null)}
                />
            )}

            {/* Modal Preview Foto Bukti */}
            {previewImage && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-xs p-4"
                    onClick={() => setPreviewImage(null)}
                >
                    <div
                        className="relative max-w-2xl w-full rounded-2xl bg-white p-3 shadow-2xl space-y-2.5"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between gap-2 px-1">
                            <p className="text-xs font-bold text-slate-800 truncate">{previewImage.title}</p>
                            <button
                                type="button"
                                onClick={() => setPreviewImage(null)}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition"
                            >
                                <Icon icon="solar:close-circle-bold" width={18} />
                            </button>
                        </div>
                        <div className="overflow-hidden rounded-xl bg-slate-100 flex items-center justify-center max-h-[75vh]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={previewImage.url}
                                alt={previewImage.title}
                                className="max-h-[75vh] w-auto object-contain"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
