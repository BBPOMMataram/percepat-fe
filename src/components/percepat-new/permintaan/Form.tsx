"use client";
import { showAlert } from "@/features/alertSlice";
import { AppDispatch, RootState } from "@/redux/store";
import api from "@/utils/api";
import dayjs from "dayjs";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import FormPerlengkapanKebersihan from "./FormPerlengkapanKebersihan";
import FormReagen from "./FormReagen";
import FormAtk from "./FromAtk";
import FormBakuPembanding from "./FormBakuPembanding";
import FormSukuCadang from "./FormSukuCadang";

function FormPermintaanPercepat() {
    const [listBarang, setListBarang] = useState<any[]>([]);
    const { user } = useSelector((state: RootState) => state.auth);
    const [jenisBarang, setTipeBarang] = useState("reagen"); // u menentukan end point saja, ga dikirim sbg payload
    const [listKaTim, setListKaTim] = useState<any[]>([]);
    const [katimId, setKaTimId] = useState<any>("");
    const [tanggal, setTanggal] = useState<string>(dayjs().format('YYYY-MM-DD'));
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    const dispatch = useDispatch<AppDispatch>();
    const router = useRouter();
    const searchParams = useSearchParams();
    const editId = searchParams.get("id");
    const editType = searchParams.get("type");
    const isEditMode = !!editId;

    const listJenisBarang = [
        'reagen', 'atk', 'baku pembanding', 'suku cadang', 'perlengkapan kebersihan'
    ];

    const getKaTim = async () => {
        try {
            const [katimRes, katuRes] = await Promise.all([
                api(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-katim`),
                api(`${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-katu`) // karena katu juga sebagai katim
            ]);

            const katim = Array.isArray(katimRes.data) ? katimRes.data : [];
            const katu = Array.isArray(katuRes.data)
                ? katuRes.data
                : katuRes.data
                  ? [katuRes.data]
                  : [];

            const merged = [...katim, ...katu].filter(
                (item) => item && (item.user?.name || item.name)
            ); // ⬅️ katu juga sebagai katim tu

            setListKaTim(merged.reverse());
            // console.log('merged', merged);

        } catch (err) {
            console.error(err);
        }
    }

    useEffect(() => {
        getKaTim();
    }, []);

    // Autofill Logic for Edit Mode
    useEffect(() => {
        if (editId && editType) {
            const fetchDetail = async () => {
                try {
                    // Fetch Header Data
                    const res = await api.get(`${process.env.NEXT_PUBLIC_BACKEND_URL_PERCEPAT}/api/v1/permintaan-${editType.replace(/\s+/g, '-')}/${editId}`);
                    const data = res.data.data;

                    setTipeBarang(editType.replace(/-/g, ' '));
                    setKaTimId(data.katimId);
                    setTanggal(dayjs(data.created_at || data.tgl_permintaan).format('YYYY-MM-DD'));

                    // Fetch Items Data
                    // const resItems = await api.get(`${process.env.NEXT_PUBLIC_BACKEND_URL_PERCEPAT}/api/v1/list-permintaan-${editType.replace(/\s+/g, '-')}/${editId}`);

                    let mappedJenis = "reagen";
                    if (editType === 'atk') mappedJenis = "ATK";
                    if (editType === 'baku pembanding' || editType === 'baku-pembanding') mappedJenis = "baku_pembanding";
                    if (editType === 'perlengkapan kebersihan') mappedJenis = "barang";
                    if (editType === 'suku-cadang' || editType === 'suku cadang') mappedJenis = "suku_cadang";

                    const items = data.listBarang.map((it: any) => {
                        const barang = it.barang || it.atk || it.suku_cadang || it.sukuCadang || it.baku_pembanding || it.bakuPembanding || {};
                        return {
                            id: barang.id,
                            kode_baru: barang.kode_baru || "",
                            nama: barang.name || "",
                            letak: barang.letak || "",
                            satuan: barang.satuan || "",
                            expired: barang.expired || null,
                            jumlah: it.jumlahpermintaan || it.jumlah,
                            keterangan: it.keterangan,
                            jenis: mappedJenis
                        };
                    });

                    console.log("Data edit yang dimapping:", items);

                    setListBarang(items);
                } catch (err) {
                    console.error("Gagal mengambil data edit:", err);
                    dispatch(showAlert({ type: "error", message: "Gagal memuat data permintaan", description: "Terjadi kesalahan saat mengambil data." }));
                }
            };
            fetchDetail();
        }
    }, [editId, editType, dispatch]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (listBarang.length === 0) return alert("Belum ada barang yang diajukan");

        if (!katimId) {
            alert("Silahkan pilih KaTim terlebih dahulu.");
            return;
        }

        const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL_PERCEPAT;
        if (!baseUrl) {
            console.log("Konfigurasi .env tidak ditemukan (NEXT_PUBLIC_BACKEND_URL_PERCEPAT).");
            return;
        }

        let url = baseUrl;
        let redirectUrlAfterSubmit = '';
        switch (jenisBarang) {
            case 'reagen':
                url += `/api/v1/permintaan-reagen`;
                redirectUrlAfterSubmit = '/percepat-new/permintaan/reagen';
                break;
            case 'baku pembanding':
                url += `/api/v1/permintaan-baku-pembanding`;
                redirectUrlAfterSubmit = '/percepat-new/permintaan/baku-pembanding';
                break;
            case 'atk':
                url += `/api/v1/permintaan-atk`;
                redirectUrlAfterSubmit = '/percepat-new/permintaan/atk';
                break;
            case 'suku cadang':
                url += `/api/v1/permintaan-suku-cadang`;
                redirectUrlAfterSubmit = '/percepat-new/permintaan/suku-cadang';
                break;
            case 'perlengkapan kebersihan':
                url += `/api/v1/permintaan-perlengkapan-kebersihan`;
                redirectUrlAfterSubmit = '/percepat-new/permintaan/perlengkapan-kebersihan';
                break;
            default:
                alert("Jenis barang tidak valid.");
                return;
        }

        if (isEditMode) url += `/${editId}`;

        setIsSubmitting(true);

        const payload = {
            ...(isEditMode && { _method: 'PUT' }),
            jenisBarang,
            listBarang,
            pemohon: user,
            katimId,
            createdAt: tanggal,
        };

        api.post(url, payload)
            .then((res) => {
                dispatch(showAlert({
                    type: "success",
                    message: res.data.message || `Berhasil ${isEditMode ? 'memperbarui' : 'mengajukan'} Permintaan ${jenisBarang}`,
                    description: res.data.message || `Berhasil ${isEditMode ? 'memperbarui' : 'mengajukan'} permintaan`
                }));
                setListBarang([]);
                router.push(redirectUrlAfterSubmit);
                setIsSubmitting(false);
            })
            .catch((err) => {
                dispatch(showAlert({
                    type: "error",
                    message: err?.response?.data?.message || err.message,
                    description: err.response?.data?.message || "No Message from Backend"
                }));
                console.log(err);
                setIsSubmitting(false);
            });
    };

    return (
        <div className="max-w-4xl mx-auto p-6 space-y-6">
            <h1 className="md:text-2xl font-semibold text-center">Form Permintaan Inventaris</h1>

            <div className="space-y-2 mb-10">
                {/* TIPE BARANG */}
                <div className="mb-6 flex gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 ar-label-required">
                            Jenis Barang
                        </label>
                        <select
                            name="role_id"
                            value={jenisBarang}
                            onChange={(e) => setTipeBarang(e.target.value)}
                            required
                            className="ar-input-text-purple"
                        >
                            {listJenisBarang.map((jb, index) => {
                                return (
                                    <option key={index} value={jb}>
                                        {jb.toUpperCase()}
                                    </option>
                                );
                            })}
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 ar-label-required">
                            Katim
                        </label>
                        <select
                            name="katim_id"
                            value={katimId}
                            onChange={(e) => setKaTimId(e.target.value)}
                            required
                            className="ar-input-text-purple"
                        >
                            <option value="">-- Pilih Katim --</option>
                            {listKaTim.map((kaTim, index) => (
                                <option key={kaTim?.user_id || kaTim?.id || index} value={kaTim?.user_id || kaTim?.user?.id || kaTim?.id || ""}>
                                    {kaTim?.user?.name || kaTim?.name || "-"}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="ml-auto">
                        <label className="block text-sm font-medium text-gray-700 ar-label-required">
                            Tanggal
                        </label>
                        <input
                            type="date"
                            value={tanggal}
                            onChange={(e) => setTanggal(e.target.value)}
                            required
                            className="ar-input-text-purple"
                        />
                    </div>
                </div>

                <>
                    {/* FORM PERMINTAAN */}
                    {jenisBarang === 'reagen' && (
                        <FormReagen listBarang={listBarang} setListBarang={setListBarang} />
                    )}
                    {jenisBarang === 'baku pembanding' && (
                        <FormBakuPembanding listBarang={listBarang} setListBarang={setListBarang} />
                    )}
                    {jenisBarang === 'atk' && (
                        <FormAtk listBarang={listBarang} setListBarang={setListBarang} />
                    )}
                    {jenisBarang === 'suku cadang' && (
                        <FormSukuCadang listBarang={listBarang} setListBarang={setListBarang} />
                    )}
                    {jenisBarang === 'perlengkapan kebersihan' && (
                        <FormPerlengkapanKebersihan listBarang={listBarang} setListBarang={setListBarang} />
                    )}

                    {/* CATATAN */}
                    {/* <div className="mt-6">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Catatan
                        </label>
                        <textarea
                            className="ar-input-text-purple w-full h-24 resize-none"
                            placeholder="Tambahkan catatan jika diperlukan..."
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                        />
                    </div> */}

                    {/* SUBMIT BUTTON */}
                    <div className="mt-6">
                        <button
                            onClick={handleSubmit}
                            disabled={isSubmitting || listBarang.length === 0}
                            className={`w-full py-3 px-4 rounded font-semibold ${isSubmitting || listBarang.length === 0
                                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                : isEditMode
                                    ? 'bg-green-500 text-white hover:bg-green-600'
                                    : 'bg-blue-500 text-white hover:bg-blue-600'
                                }`}
                        >
                            {isSubmitting
                                ? (isEditMode ? 'Memperbarui...' : 'Mengirim...')
                                : (isEditMode ? 'Perbarui Permintaan' : 'Ajukan Permintaan')
                            }
                        </button>
                    </div>

                    {/* LIST BARANG YANG DIAJUKAN */}

                </>

            </div>

        </div>
    );
}

export default function Page() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <FormPermintaanPercepat />
        </Suspense>
    );
}