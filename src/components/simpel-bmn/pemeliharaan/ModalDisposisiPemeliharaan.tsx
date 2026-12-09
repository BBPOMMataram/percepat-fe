import { showAlert } from "@/features/alertSlice";
import { AppDispatch, RootState } from "@/redux/store";
import api from "@/utils/api";
import { Icon } from "@iconify/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

interface ModalDisposisiPemeliharaanProps {
    show: boolean;
    onClose: () => void;
    code: string;
    updateDataDisposisi: (status?: string) => void;
}

type DispositionStatus = "pending" | "forwarded" | "in_progress" | "done" | "rb" | "rejected" | null;

interface ConfirmDialogState {
    isRejected: boolean;
    isMarkedDone: false | "done" | "rb";
    title: string;
    description: string;
    confirmLabel: string;
    variant: "primary" | "danger" | "success";
}

export default function ModalDisposisiPemeliharaan({
    show,
    onClose,
    code,
    updateDataDisposisi,
}: ModalDisposisiPemeliharaanProps) {
    const dispatch = useDispatch<AppDispatch>();

    const [detailData, setDetailData] = useState<any>(null);
    const [mergedDetailData, setMergedDetailData] = useState<any>(null);
    const [note, setNote] = useState<string>("");
    const [kabalai, setKabalai] = useState<any>(null);
    const [kaTu, setKaTu] = useState<any>(null);
    const [listPetugasBmn, setListPetugasBmn] = useState<any[]>([]);
    const [petugasBmnSelected, setPetugasBmnSelected] = useState<any>(null);
    const [listPpk, setListPpk] = useState<any[]>([]);
    const [ppkSelected, setPpkSelected] = useState<any>(null);
    const [listPp, setListPp] = useState<any[]>([]);
    const [ppSelected, setPpSelected] = useState<any>(null);
    const [isLoadingModal, setIsLoadingModal] = useState<boolean>(false);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [isButuhPengadaan, setIsButuhPengadaan] = useState<boolean>(false);
    const [itemPengadaan, setItemPengadaan] = useState<any>({
        name: "",
        qty: 1,
        satuan: "",
    });
    const [listPengadaan, setListPengadaan] = useState<any[]>([]);
    const [isDone, setIsDone] = useState<boolean>(false);
    const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

    const { user } = useSelector((state: RootState) => state.auth);
    const inputPengadaanRef = useRef<HTMLInputElement>(null);

    const isKaTu = user?.employee?.group_jabatan?.id === 2;
    const isKatimPengujian = Boolean(user?.employee?.is_katim_pengujian);
    const isKaBalai = user?.employee?.group_jabatan?.id === 1;
    const isPetugasBmn = Boolean(user?.employee?.petugas_bmn);
    const isPpk = Boolean(user?.employee?.is_ppk);
    const isPp = Boolean(user?.employee?.is_pp);
    const isKaTim = user?.employee?.group_jabatan?.id === 3;

    const notifyError = useCallback(
        (msg: string) => {
            dispatch(showAlert({ type: "error", message: msg, description: msg }));
        },
        [dispatch]
    );

    // Muat data detail + data pejabat yang relevan saja dalam 1 kali loading terpadu
    useEffect(() => {
        if (!show || !code) return;

        let cancelled = false;
        const loadModalData = async () => {
            setIsLoadingModal(true);
            try {
                const tasks: Promise<void>[] = [];
                let fetchedDetail: any = null;

                tasks.push(
                    api
                        .post(`${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-detail`, { code })
                        .then((res) => {
                            fetchedDetail = res?.data ?? null;
                        })
                );

                if (isKaTu || isKatimPengujian) {
                    tasks.push(
                        api(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-kabalai`)
                            .then((res) => {
                                if (!cancelled) setKabalai(res.data?.user ?? null);
                            })
                            .catch((err) => console.error("Gagal memuat Kabalai:", err))
                    );
                }

                if (isKaTim) {
                    tasks.push(
                        api(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-katu`)
                            .then((res) => {
                                if (!cancelled) setKaTu(res.data?.user ?? null);
                            })
                            .catch((err) => console.error("Gagal memuat KaTU:", err))
                    );
                }

                if (isKaBalai) {
                    tasks.push(
                        api(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-petugas-bmn`)
                            .then((res) => {
                                if (!cancelled) setListPetugasBmn(Array.isArray(res.data) ? res.data : []);
                            })
                            .catch((err) => console.error("Gagal memuat Petugas BMN:", err))
                    );
                }

                if (isPetugasBmn) {
                    tasks.push(
                        api(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-ppk`)
                            .then((res) => {
                                if (!cancelled) setListPpk(Array.isArray(res.data) ? res.data : []);
                            })
                            .catch((err) => console.error("Gagal memuat PPK:", err))
                    );
                }

                if (isPpk) {
                    tasks.push(
                        api(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-pp`)
                            .then((res) => {
                                if (!cancelled) setListPp(Array.isArray(res.data) ? res.data : []);
                            })
                            .catch((err) => console.error("Gagal memuat PP:", err))
                    );
                }

                await Promise.all(tasks);
                if (cancelled) return;

                setDetailData(fetchedDetail);

                if (fetchedDetail && typeof fetchedDetail === "object") {
                    const ids: string[] = [];
                    if (fetchedDetail.petugas?.external_user_id) ids.push(fetchedDetail.petugas.external_user_id);
                    if (fetchedDetail.pelapor?.external_user_id) ids.push(fetchedDetail.pelapor.external_user_id);
                    fetchedDetail.disposisi_new_pemeliharaan?.forEach((d: any) => {
                        if (d.from_user?.external_user_id) ids.push(d.from_user.external_user_id);
                        if (d.to_user?.external_user_id) ids.push(d.to_user.external_user_id);
                    });

                    const uniqueIds = [...new Set(ids)];
                    let merged = fetchedDetail;

                    if (uniqueIds.length > 0) {
                        try {
                            const batchRes = await api.post(
                                `${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-user-batch`,
                                { ids: uniqueIds }
                            );
                            const authUsers = batchRes.data || [];
                            const authMap: Record<string, any> = {};
                            authUsers.forEach((u: any) => {
                                authMap[u.id] = u;
                            });

                            merged = {
                                ...fetchedDetail,
                                petugas: fetchedDetail.petugas
                                    ? {
                                          ...fetchedDetail.petugas,
                                          auth_user: authMap[fetchedDetail.petugas.external_user_id] || null,
                                      }
                                    : null,
                                pelapor: fetchedDetail.pelapor
                                    ? {
                                          ...fetchedDetail.pelapor,
                                          auth_user: authMap[fetchedDetail.pelapor.external_user_id] || null,
                                      }
                                    : null,
                                disposisi_new_pemeliharaan:
                                    fetchedDetail.disposisi_new_pemeliharaan?.map((d: any) => ({
                                        ...d,
                                        from_user: d.from_user
                                            ? {
                                                  ...d.from_user,
                                                  auth_user: authMap[d.from_user.external_user_id] || null,
                                              }
                                            : null,
                                        to_user: d.to_user
                                            ? {
                                                  ...d.to_user,
                                                  auth_user: authMap[d.to_user.external_user_id] || null,
                                              }
                                            : null,
                                    })) || [],
                            };
                        } catch (batchErr) {
                            console.error("Gagal memuat batch user disposisi:", batchErr);
                        }
                    }

                    if (!cancelled) {
                        setMergedDetailData(merged);
                        const lastDispo = merged?.disposisi_new_pemeliharaan?.at(-1);
                        const shouldMarkDone =
                            lastDispo?.status === "in_progress" ||
                            Boolean(lastDispo?.from_user?.auth_user?.employee?.is_pp);
                        setIsDone(shouldMarkDone);
                    }
                }
            } catch (err) {
                console.error("Gagal memuat data modal disposisi:", err);
            } finally {
                if (!cancelled) setIsLoadingModal(false);
            }
        };

        loadModalData();
        return () => {
            cancelled = true;
        };
    }, [show, code, isKaTu, isKatimPengujian, isKaTim, isKaBalai, isPetugasBmn, isPpk]);

    const buildDisposisiPayload = (isRejected: boolean = false, isMarkedDone: false | "done" | "rb" = false) => {
        if (!note.trim()) {
            notifyError("Silakan isi catatan terlebih dahulu.");
            return null;
        }

        let toUser = null;
        let lastStatusDisposisi: DispositionStatus = null;
        let inProgress = false;

        const tipeBarang = detailData?.tipe;
        const isDisposisiBaru = detailData?.disposisi_new_pemeliharaan?.length === 1;

        if (isKaTu) {
            lastStatusDisposisi = isRejected ? "rejected" : "forwarded";
            toUser = kabalai;
        } else if (isKatimPengujian && tipeBarang === "lab" && isDisposisiBaru) {
            lastStatusDisposisi = isRejected ? "rejected" : "forwarded";
            toUser = kabalai;
        } else if (isKaTim && isDisposisiBaru) {
            lastStatusDisposisi = isRejected ? "rejected" : "forwarded";
            toUser = kaTu;
        } else if (isKaBalai) {
            lastStatusDisposisi = isRejected ? "rejected" : "forwarded";
            toUser = petugasBmnSelected;
            if (!isRejected && !petugasBmnSelected) {
                notifyError("Silakan pilih Petugas BMN terlebih dahulu.");
                return null;
            }
        } else if (isPetugasBmn) {
            lastStatusDisposisi = "forwarded";
            inProgress = true;
            toUser = user;

            if (isMarkedDone) {
                inProgress = false;
            }

            if (isButuhPengadaan) {
                inProgress = false;
                if (!ppkSelected) {
                    notifyError("Silakan pilih PPK terlebih dahulu.");
                    return null;
                }
                toUser = ppkSelected;
                if (listPengadaan.length === 0) {
                    notifyError("Silakan tambahkan minimal 1 barang pengadaan terlebih dahulu.");
                    return null;
                }
            }
        } else if (isPpk) {
            lastStatusDisposisi = "forwarded";
            toUser = ppSelected;
            if (!ppSelected) {
                notifyError("Silakan pilih PP (Pejabat Pengadaan) terlebih dahulu.");
                return null;
            }
        } else if (isPp) {
            lastStatusDisposisi = "forwarded";
            toUser = mergedDetailData?.petugas?.auth_user;
        }

        return {
            code,
            fromUser: user,
            toUser,
            note,
            lastStatusDisposisi,
            petugasBmnSelected: isKaBalai ? petugasBmnSelected : null,
            inProgress,
            isMarkedDone,
            listPengadaan,
        };
    };

    const requestSubmitConfirmation = (isRejected: boolean = false, isMarkedDone: false | "done" | "rb" = false) => {
        const payload = buildDisposisiPayload(isRejected, isMarkedDone);
        if (!payload) return;

        if (isRejected) {
            setConfirmDialog({
                isRejected: true,
                isMarkedDone: false,
                title: "Tolak Pengajuan Pemeliharaan?",
                description: "Pengajuan akan dikembalikan ke pelapor dan status tiket akan ditutup (CLOSED).",
                confirmLabel: "Ya, Tolak Pengajuan",
                variant: "danger",
            });
        } else if (isMarkedDone === "done") {
            setConfirmDialog({
                isRejected: false,
                isMarkedDone: "done",
                title: "Tandai Pemeliharaan Selesai?",
                description: "Tiket pemeliharaan akan ditutup (CLOSED) dan pemohon dapat memberikan rating layanan.",
                confirmLabel: "Ya, Tandai Selesai",
                variant: "success",
            });
        } else if (isMarkedDone === "rb") {
            setConfirmDialog({
                isRejected: false,
                isMarkedDone: "rb",
                title: "Tandai Aset Rusak Berat?",
                description: "Tiket pemeliharaan akan ditutup (CLOSED) dengan status aset Rusak Berat.",
                confirmLabel: "Ya, Tandai Rusak Berat",
                variant: "danger",
            });
        } else {
            const targetName = payload.toUser?.name || payload.toUser?.call_name;
            setConfirmDialog({
                isRejected: false,
                isMarkedDone: false,
                title: "Lanjutkan Disposisi?",
                description: targetName
                    ? `Disposisi akan diteruskan kepada ${targetName} dengan catatan yang Anda tuliskan.`
                    : "Apakah Anda yakin ingin melanjutkan proses disposisi ini?",
                confirmLabel: "Ya, Lanjutkan",
                variant: "primary",
            });
        }
    };

    const executeSubmitDisposisi = () => {
        if (!confirmDialog) return;
        const payload = buildDisposisiPayload(confirmDialog.isRejected, confirmDialog.isMarkedDone);
        if (!payload) {
            setConfirmDialog(null);
            return;
        }

        setIsSubmitting(true);
        api.post(`${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/next-disposition`, payload)
            .then((res) => {
                dispatch(
                    showAlert({
                        type: "success",
                        message: res.data.message || "Disposisi berhasil diproses",
                        description: res.data.message || "Disposisi berhasil diproses",
                    })
                );
                closeModal();
                setIsSubmitting(false);
                updateDataDisposisi();
            })
            .catch((err) => {
                dispatch(
                    showAlert({
                        type: "error",
                        message: err?.response?.data?.message || "Gagal memproses disposisi",
                        description: err?.response?.data?.message || "Gagal memproses disposisi",
                    })
                );
                console.error("Gagal submit disposisi:", err);
                setIsSubmitting(false);
                setConfirmDialog(null);
            });
    };

    const closeModal = () => {
        if (isSubmitting) return;
        setConfirmDialog(null);
        onClose();
        setNote("");
        setPetugasBmnSelected(null);
        setPpkSelected(null);
        setPpSelected(null);
        setIsDone(false);
        setIsButuhPengadaan(false);
        setListPengadaan([]);
    };

    if (!show) return null;

    const lastDispoStatus = detailData?.disposisi_new_pemeliharaan?.at(-1)?.status;
    const isDisposisiBaru = detailData?.disposisi_new_pemeliharaan?.length === 1;

    // Teks petunjuk langkah selanjutnya sesuai peran aktif
    const getFlowHint = () => {
        if (isKaTu) return kabalai?.name ? `Disposisi akan diteruskan ke Kepala Balai (${kabalai.name}).` : "Disposisi akan diteruskan ke Kepala Balai.";
        if (isKatimPengujian && detailData?.tipe === "lab" && isDisposisiBaru) {
            return kabalai?.name ? `Disposisi alat lab akan diteruskan ke Kepala Balai (${kabalai.name}).` : "Disposisi alat lab akan diteruskan ke Kepala Balai.";
        }
        if (isKaTim && isDisposisiBaru) {
            return kaTu?.name ? `Disposisi akan diteruskan ke Kepala Bagian TU (${kaTu.name}).` : "Disposisi akan diteruskan ke Kepala Bagian TU.";
        }
        if (isKaBalai) return "Pilih Petugas BMN yang akan menangani perbaikan aset ini.";
        if (isPetugasBmn) {
            if (isButuhPengadaan) return "Permintaan pengadaan akan diteruskan ke PPK yang Anda pilih.";
            if (isDone) return "Pengerjaan selesai? Klik Tandai Selesai / Rusak Berat untuk menutup tiket (CLOSED), atau centang Butuh Pengadaan jika perlu pembelian suku cadang.";
            return "Klik Tindak Lanjut untuk menandai pekerjaan sedang berlangsung (In Progress).";
        }
        if (isPpk && detailData?.disposisi_new_pemeliharaan?.length > 1) {
            return "Pilih Pejabat Pengadaan (PP) untuk menindaklanjuti permintaan pengadaan barang.";
        }
        if (isPp) {
            const petugasName = mergedDetailData?.petugas?.auth_user?.name || mergedDetailData?.petugas?.name;
            return petugasName
                ? `Setelah pengadaan selesai, klik Tindak Lanjut untuk mengembalikan tiket ke Petugas BMN (${petugasName}) agar pekerjaan diselesaikan & ditutup.`
                : "Setelah pengadaan selesai, klik Tindak Lanjut untuk mengembalikan tiket ke Petugas BMN agar pekerjaan diselesaikan & ditutup.";
        }
        return null;
    };

    const flowHint = getFlowHint();

    return (
        <div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
            onClick={closeModal}
        >
            <div
                className="relative flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[calc(100vh-2rem)] overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#072448] via-[#0b3c68] to-[#005baa] px-5 py-3.5 text-white shrink-0">
                    <div className="flex items-center gap-2.5">
                        <Icon icon="solar:pen-new-square-bold" width={19} className="text-blue-200" />
                        <h2 className="text-sm sm:text-base font-bold">
                            Tindak Lanjut Disposisi {code ? `#${code}` : ""}
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={closeModal}
                        disabled={isSubmitting}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition"
                        title="Tutup"
                    >
                        <Icon icon="solar:close-circle-bold" width={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                    {isLoadingModal ? (
                        <div className="flex flex-col items-center justify-center py-12 gap-2.5 text-slate-400">
                            <Icon icon="solar:refresh-circle-bold" width={28} className="animate-spin text-[#005baa]" />
                            <span className="text-xs font-semibold">Menyiapkan form disposisi...</span>
                        </div>
                    ) : (
                        <>
                            {flowHint && (
                                <div className="flex items-start gap-2.5 rounded-xl border border-blue-200/80 bg-blue-50/70 px-3.5 py-2.5 text-xs text-[#0b3c68]">
                                    <Icon icon="solar:info-circle-bold" width={17} className="shrink-0 text-[#005baa] mt-0.5" />
                                    <span className="leading-relaxed">{flowHint}</span>
                                </div>
                            )}

                            {/* Catatan Disposisi */}
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Catatan Disposisi <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition min-h-[88px]"
                                    placeholder="Tuliskan catatan atau arahan tindak lanjut..."
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                />
                            </div>

                            {/* Pilih Petugas BMN (Kabalai) */}
                            {isKaBalai && (
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Petugas BMN <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs sm:text-sm text-slate-800 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                        value={petugasBmnSelected?.id || ""}
                                        onChange={(e) => {
                                            const selectedUser = listPetugasBmn.find(
                                                (item) => String(item.user?.id) === e.target.value
                                            )?.user;
                                            setPetugasBmnSelected(selectedUser || null);
                                        }}
                                    >
                                        <option value="">-- Pilih Petugas BMN --</option>
                                        {listPetugasBmn.length > 0 ? (
                                            listPetugasBmn.map((item) => (
                                                <option key={item.user?.id} value={item.user?.id}>
                                                    {item.user?.call_name || item.user?.name} ({item.petugas_bmn?.name || "BMN"})
                                                </option>
                                            ))
                                        ) : (
                                            <option value="" disabled>
                                                Tidak ada data petugas BMN
                                            </option>
                                        )}
                                    </select>
                                </div>
                            )}

                            {/* Opsi Pengadaan (Petugas BMN saat In Progress) */}
                            {isPetugasBmn && lastDispoStatus === "in_progress" && (
                                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            className="h-4 w-4 rounded border-slate-300 text-[#005baa] focus:ring-[#005baa]"
                                            checked={isButuhPengadaan}
                                            onChange={(e) => {
                                                setIsButuhPengadaan(e.target.checked);
                                                setIsDone(!e.target.checked);
                                            }}
                                        />
                                        <span className="text-xs font-bold text-slate-800">
                                            Butuh Pengadaan Barang / Suku Cadang
                                        </span>
                                    </label>

                                    {isButuhPengadaan && (
                                        <div className="space-y-3 pt-2 border-t border-slate-200/80">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                                    Pejabat Pembuat Komitmen (PPK) <span className="text-rose-500">*</span>
                                                </label>
                                                <select
                                                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm text-slate-800 focus:border-[#005baa] focus:outline-none transition"
                                                    value={ppkSelected?.id || ""}
                                                    onChange={(e) => {
                                                        const selectedUser = listPpk.find(
                                                            (item) => String(item.user?.id) === e.target.value
                                                        )?.user;
                                                        setPpkSelected(selectedUser || null);
                                                    }}
                                                >
                                                    <option value="">-- Pilih PPK --</option>
                                                    {listPpk.length > 0 ? (
                                                        listPpk.map((item) => (
                                                            <option key={item.user?.id} value={item.user?.id}>
                                                                {item.user?.call_name || item.user?.name}
                                                            </option>
                                                        ))
                                                    ) : (
                                                        <option value="" disabled>
                                                            Tidak ada data PPK
                                                        </option>
                                                    )}
                                                </select>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="block text-xs font-semibold text-slate-700">
                                                    Daftar Barang Pengadaan <span className="text-rose-500">*</span>
                                                </label>
                                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                                    <input
                                                        type="text"
                                                        className="sm:col-span-5 h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:outline-none"
                                                        value={itemPengadaan.name || ""}
                                                        onChange={(e) =>
                                                            setItemPengadaan((prev: any) => ({ ...prev, name: e.target.value }))
                                                        }
                                                        ref={inputPengadaanRef}
                                                        placeholder="Nama barang..."
                                                    />
                                                    <input
                                                        type="number"
                                                        className="sm:col-span-2 h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-[#005baa] focus:outline-none"
                                                        value={itemPengadaan.qty}
                                                        onChange={(e) =>
                                                            setItemPengadaan((prev: any) => ({ ...prev, qty: e.target.value }))
                                                        }
                                                        placeholder="Qty"
                                                        min={1}
                                                    />
                                                    <input
                                                        type="text"
                                                        className="sm:col-span-3 h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:outline-none"
                                                        value={itemPengadaan.satuan}
                                                        onChange={(e) =>
                                                            setItemPengadaan((prev: any) => ({ ...prev, satuan: e.target.value }))
                                                        }
                                                        placeholder="Satuan (pcs, unit)"
                                                    />
                                                    <button
                                                        type="button"
                                                        className="sm:col-span-2 h-9 inline-flex items-center justify-center rounded-xl bg-[#005baa] px-3 text-xs font-semibold text-white hover:bg-[#00448a] transition"
                                                        onClick={() => {
                                                            if (!itemPengadaan.name?.trim() || !itemPengadaan.qty || !itemPengadaan.satuan?.trim()) {
                                                                notifyError("Lengkapi nama, jumlah, dan satuan barang pengadaan.");
                                                                return;
                                                            }
                                                            setListPengadaan((list) => [
                                                                ...list,
                                                                {
                                                                    name: itemPengadaan.name.trim(),
                                                                    qty: parseInt(itemPengadaan.qty, 10) || 1,
                                                                    satuan: itemPengadaan.satuan.trim(),
                                                                },
                                                            ]);
                                                            setItemPengadaan({ name: "", qty: 1, satuan: "" });
                                                            inputPengadaanRef.current?.focus();
                                                        }}
                                                    >
                                                        + Tambah
                                                    </button>
                                                </div>

                                                {listPengadaan.length > 0 && (
                                                    <ul className="divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
                                                        {listPengadaan.map((item, index) => (
                                                            <li key={index} className="flex items-center justify-between gap-2 py-1.5">
                                                                <span className="font-medium text-slate-800">
                                                                    {index + 1}. {item.name}{" "}
                                                                    <span className="text-slate-500">
                                                                        ({item.qty} {item.satuan})
                                                                    </span>
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setListPengadaan((prev) => prev.filter((_, idx) => idx !== index))
                                                                    }
                                                                    className="text-slate-400 hover:text-rose-600 transition"
                                                                    title="Hapus item"
                                                                >
                                                                    <Icon icon="solar:close-circle-bold" width={15} />
                                                                </button>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Pilih PP (PPK) */}
                            {isPpk && detailData?.disposisi_new_pemeliharaan?.length > 1 && (
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Pejabat Pengadaan (PP) <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs sm:text-sm text-slate-800 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                                        value={ppSelected?.id || ""}
                                        onChange={(e) => {
                                            const selectedUser = listPp.find(
                                                (item) => String(item.user?.id) === e.target.value
                                            )?.user;
                                            setPpSelected(selectedUser || null);
                                        }}
                                    >
                                        <option value="">-- Pilih PP --</option>
                                        {listPp.length > 0 ? (
                                            listPp.map((item) => (
                                                <option key={item.user?.id} value={item.user?.id}>
                                                    {item.user?.call_name || item.user?.name}
                                                </option>
                                            ))
                                        ) : (
                                            <option value="" disabled>
                                                Tidak ada data PP
                                            </option>
                                        )}
                                    </select>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer Aksi */}
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-3.5 shrink-0">
                    {isPetugasBmn && isDone ? (
                        <>
                            <button
                                type="button"
                                onClick={() => requestSubmitConfirmation(false, "done")}
                                disabled={isSubmitting || isLoadingModal}
                                className="h-9 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 disabled:opacity-50 transition"
                            >
                                <Icon icon="solar:check-circle-bold" width={15} />
                                <span>Tandai Selesai</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => requestSubmitConfirmation(false, "rb")}
                                disabled={isSubmitting || isLoadingModal}
                                className="h-9 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-2xs hover:bg-rose-700 disabled:opacity-50 transition"
                            >
                                <Icon icon="solar:danger-triangle-bold" width={15} />
                                <span>Tandai Rusak Berat</span>
                            </button>
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={() => requestSubmitConfirmation(false)}
                            disabled={isSubmitting || isLoadingModal}
                            className="h-9 inline-flex items-center gap-1.5 rounded-xl bg-[#005baa] px-4 text-xs font-bold text-white shadow-2xs hover:bg-[#00448a] disabled:opacity-50 transition"
                        >
                            <Icon icon="solar:plain-bold" width={15} />
                            <span>Tindak Lanjut</span>
                        </button>
                    )}

                    {!isPetugasBmn && user?.id !== detailData?.pelapor?.external_user_id && (
                        <button
                            type="button"
                            onClick={() => requestSubmitConfirmation(true)}
                            disabled={isSubmitting || isLoadingModal}
                            className="h-9 inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition"
                        >
                            <Icon icon="solar:close-circle-bold" width={15} />
                            <span>Tolak</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={closeModal}
                        disabled={isSubmitting}
                        className="h-9 inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                    >
                        Tutup
                    </button>
                </div>

                {/* Dialog Konfirmasi Modern (Menggantikan window.confirm bawaan browser) */}
                {confirmDialog && (
                    <div
                        className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/55 backdrop-blur-[1px] p-4"
                        onClick={() => !isSubmitting && setConfirmDialog(null)}
                    >
                        <div
                            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="flex items-start gap-3">
                                <div
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                        confirmDialog.variant === "danger"
                                            ? "bg-rose-50 text-rose-600"
                                            : confirmDialog.variant === "success"
                                            ? "bg-emerald-50 text-emerald-600"
                                            : "bg-blue-50 text-[#005baa]"
                                    }`}
                                >
                                    <Icon
                                        icon={
                                            confirmDialog.variant === "danger"
                                                ? "solar:danger-triangle-bold"
                                                : confirmDialog.variant === "success"
                                                ? "solar:check-circle-bold"
                                                : "solar:question-circle-bold"
                                        }
                                        width={22}
                                    />
                                </div>
                                <div className="space-y-1">
                                    <h4 className="text-sm font-bold text-slate-900">{confirmDialog.title}</h4>
                                    <p className="text-xs text-slate-600 leading-relaxed">{confirmDialog.description}</p>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => setConfirmDialog(null)}
                                    className="h-9 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                                >
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={executeSubmitDisposisi}
                                    className={`h-9 inline-flex items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white shadow-2xs disabled:opacity-50 transition ${
                                        confirmDialog.variant === "danger"
                                            ? "bg-rose-600 hover:bg-rose-700"
                                            : confirmDialog.variant === "success"
                                            ? "bg-emerald-600 hover:bg-emerald-700"
                                            : "bg-[#005baa] hover:bg-[#00448a]"
                                    }`}
                                >
                                    {isSubmitting && (
                                        <Icon icon="solar:refresh-circle-bold" width={15} className="animate-spin" />
                                    )}
                                    <span>{isSubmitting ? "Memproses..." : confirmDialog.confirmLabel}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
