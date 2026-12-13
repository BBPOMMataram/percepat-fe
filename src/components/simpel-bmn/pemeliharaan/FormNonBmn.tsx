import { showAlert } from "@/features/alertSlice";
import { AppDispatch } from "@/redux/store";
import api from "@/utils/api";
import { Icon } from "@iconify/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { ModalWebcamInputBarang } from "./ModalWebcamInputBarang";

export default function FormNonBmn({ user, kaTu, kaTimId }: { user: any, kaTu: any, kaTimId: string }) {
    const [listBarang, setListBarang] = useState<any>([]);
    const [namaBarang, setNamaBarang] = useState("");
    const [merkBarang, setMerkBarang] = useState("");
    const [lokasiBarang, setLokasiBarang] = useState("");
    const [webcamIndex, setWebcamIndex] = useState<number | null>(null);
    const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
    const [note, setNote] = useState<string>("");
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    const dispatch = useDispatch<AppDispatch>();
    const router = useRouter();

    const handleInput = () => {
        if (!namaBarang || !merkBarang || !lokasiBarang) {
            dispatch(showAlert({ type: "error", message: "Lengkapi nama, merk, dan lokasi barang terlebih dahulu.", description: "Lengkapi nama, merk, dan lokasi barang terlebih dahulu." }));
            return;
        }

        if (listBarang.some((b: any) => b.namaBarang === namaBarang)) {
            dispatch(showAlert({ type: "error", message: "Nama barang sudah ada dalam daftar.", description: "Nama barang sudah ada dalam daftar." }));
            return;
        }

        setListBarang([
            ...listBarang,
            {
                namaBarang,
                merkBarang,
                lokasiBarang,
                keluhan: "",
            },
        ]);
    }

    const handleSubmit = (e: any) => {
        e.preventDefault();

        if (listBarang.length === 0) {
            dispatch(showAlert({ type: "error", message: "Belum ada barang yang diajukan.", description: "Belum ada barang yang diajukan." }));
            return;
        }

        if (user?.employee?.fungsi_id !== 1 && user?.employee?.group_jabatan?.id !== 3 && !kaTimId) {
            dispatch(showAlert({ type: "error", message: "Silakan pilih Katim terlebih dahulu.", description: "Silakan pilih Katim terlebih dahulu." }));
            return;
        }

        const adaKosong = listBarang.some((item: any) => {
            return !item.keluhan || item.keluhan.trim() === "";
        });

        if (adaKosong) {
            const itemKosong = listBarang.find((item: any) => !item.keluhan || item.keluhan.trim() === "");
            const msg = `Keluhan untuk barang ${itemKosong.namaBarang} belum diisi.`;
            dispatch(showAlert({ type: "error", message: msg, description: msg }));
            return;
        }

        setIsSubmitting(true);
        let disposisiToId = null;

        // JIKA BUKAN BARANG LAB MAKA DISPO KE KATIM (UNTUK SELAIN TU) ATAU KATU (UNTUK TU ATAU KATIM SENDIRI)
        if (user?.employee?.fungsi_id !== 1 && user?.employee?.group_jabatan?.id !== 3) {
            disposisiToId = kaTimId;
        } else {
            disposisiToId = kaTu?.user_id;
        }

        const payloadListBarang = listBarang.map(({ buktiPreview, ...rest }: any) => rest);
        api.post(
            `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/store-new-pemeliharaan-nonbmn`,
            {
                tipeBarang: 'non-bmn',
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
    }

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

    return (
        <div className="space-y-4">
            {/* Input Barang Non-BMN */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#005baa]">
                        <Icon icon="solar:box-minimalistic-bold" width={16} />
                    </div>
                    <h2 className="text-sm font-bold text-slate-800">Tambah Barang Non-BMN</h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                    <input
                        type="text"
                        value={namaBarang}
                        onChange={(e) => setNamaBarang(e.target.value)}
                        className="md:col-span-4 h-10 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        placeholder="Nama Barang"
                        autoFocus
                    />
                    <input
                        type="text"
                        value={merkBarang}
                        onChange={(e) => setMerkBarang(e.target.value)}
                        className="md:col-span-3 h-10 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        placeholder="Merk Barang"
                    />
                    <input
                        type="text"
                        value={lokasiBarang}
                        onChange={(e) => setLokasiBarang(e.target.value)}
                        className="md:col-span-3 h-10 rounded-xl border border-slate-200 bg-slate-50/50 px-3 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:bg-white focus:outline-none transition"
                        placeholder="Lokasi Barang"
                    />
                    <button
                        type="button"
                        onClick={handleInput}
                        className="md:col-span-2 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#005baa] px-4 text-xs sm:text-sm font-semibold text-white shadow-2xs hover:bg-[#00448a] active:scale-[0.99] transition"
                    >
                        <Icon icon="solar:add-circle-bold" width={16} />
                        <span>Tambah</span>
                    </button>
                </div>
            </div>

            {listBarang.length > 0 && (
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
                        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                            <h2 className="text-sm font-bold text-slate-800">
                                Daftar Barang Non-BMN Diajukan ({listBarang.length})
                            </h2>
                            <span className="text-[11px] text-slate-400">
                                Isi keluhan dan unggah bukti foto kerusakan
                            </span>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-700 font-semibold text-[11px] uppercase tracking-wider">
                                        <th className="px-4 py-3">NAMA BARANG</th>
                                        <th className="px-4 py-3">MERK &amp; LOKASI</th>
                                        <th className="px-4 py-3 min-w-[200px]">KELUHAN <span className="text-rose-500">*</span></th>
                                        <th className="px-4 py-3 min-w-[220px]">BUKTI FOTO</th>
                                        <th className="px-3 py-3 text-center w-14">AKSI</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-slate-700">
                                    {listBarang.map((item: any, i: number) => (
                                        <tr key={i} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="px-4 py-3 align-top font-semibold text-slate-900">
                                                {item.namaBarang}
                                            </td>
                                            <td className="px-4 py-3 align-top">
                                                <div className="text-slate-700 font-medium">{item.merkBarang}</div>
                                                {item.lokasiBarang && (
                                                    <div className="text-[11px] text-slate-400 mt-0.5">{item.lokasiBarang}</div>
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
                                                    {item.buktiPreview && (
                                                        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setPreviewImage({
                                                                        url: item.buktiPreview,
                                                                        title: item.namaBarang,
                                                                    })
                                                                }
                                                                className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white group"
                                                                title="Klik untuk memperbesar foto"
                                                            >
                                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                <img
                                                                    src={item.buktiPreview}
                                                                    alt={`Bukti ${item.namaBarang}`}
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
                                                                            title: item.namaBarang,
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

            {webcamIndex !== null && (
                <ModalWebcamInputBarang
                    index={webcamIndex}
                    updateBukti={updateBukti}
                    onClose={() => setWebcamIndex(null)}
                />
            )}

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