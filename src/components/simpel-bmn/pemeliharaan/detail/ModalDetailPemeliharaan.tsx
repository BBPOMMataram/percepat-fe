import { showAlert } from "@/features/alertSlice";
import { AppDispatch, RootState } from "@/redux/store";
import api from "@/utils/api";
import { Icon } from "@iconify/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import ModalDisposisiPemeliharaan from "../ModalDisposisiPemeliharaan";
import DetailPemeliharaan from "./DetailPemeliharaan";
import ListDisposisiPemeliharaan from "./ListDisposisiPemeliharaan";
import PermintaanBarangPemeliharaan from "./PermintaanBarangPemeliharaan";
import TableListBarangSimpelBmn from "./TableListBarang";
import TableListBarangNonBmnSimpelBmn from "./TableListBarangNonBmn";

interface ModalDetailPemeliharaanProps {
    show: boolean;
    onClose: () => void;
    code: string;
    updateDataDisposisi?: () => void;
}

export default function ModalDetailPemeliharaan({
    show,
    onClose,
    code,
    updateDataDisposisi,
}: ModalDetailPemeliharaanProps) {
    const dispatch = useDispatch<AppDispatch>();

    const [detailData, setDetailData] = useState<any>(null);
    const [pelaporData, setPelaporData] = useState<any>(null);
    const [listDisposisi, setListDisposisi] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [showModalDisposisi, setShowModalDisposisi] = useState<boolean>(false);

    const printRef = useRef<HTMLDivElement>(null);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const { user } = useSelector((state: RootState) => state.auth);

    const getDetailPemeliharaan = useCallback(async () => {
        if (!code) return;

        setIsLoading(true);
        try {
            const res = await api.post(
                `${process.env.NEXT_PUBLIC_BACKEND_URL_SIMPEL_BMN}/api/get-pemeliharaan-detail`,
                { code }
            );
            const detail = res?.data;
            setDetailData(detail);
            setListDisposisi(detail?.disposisi_new_pemeliharaan ?? []);

            const pelaporExtId = detail?.pelapor?.external_user_id;
            if (pelaporExtId) {
                try {
                    const pelaporRes = await api.get(
                        `${process.env.NEXT_PUBLIC_BACKEND_URL_AUTH}/api/get-user-by-id/${pelaporExtId}`
                    );
                    setPelaporData(pelaporRes?.data ?? null);
                } catch (err) {
                    console.error("Gagal memuat profil pelapor:", err);
                }
            } else {
                setPelaporData(null);
            }
        } catch (err) {
            dispatch(
                showAlert({
                    type: "error",
                    message: "Pemeliharaan tidak ditemukan",
                    description: "Pemeliharaan tidak ditemukan",
                })
            );
            setDetailData(null);
            setPelaporData(null);
            setListDisposisi([]);
            console.error("Gagal memuat detail pemeliharaan:", err);
            onCloseRef.current();
        } finally {
            setIsLoading(false);
        }
    }, [code, dispatch]);

    useEffect(() => {
        if (show && code) {
            getDetailPemeliharaan();
        }
    }, [show, code, getDetailPemeliharaan]);

    const handlePrint = () => {
        const content = printRef.current;
        if (!content) return;

        const printWindow = window.open("", "", "width=900,height=650");
        const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
            .map((node) => node.outerHTML)
            .join("\n");

        printWindow?.document.write(`
            <html>
                <head>
                    <title>Cetak Pemeliharaan</title>
                    ${styles}
                    <style>
                        @page { size: A4; }
                        .button-action { display: none; }
                    </style>
                </head>
                <body>
                    ${content.innerHTML}
                </body>
            </html>
        `);

        printWindow?.document.close();

        setTimeout(() => {
            printWindow?.focus();
            printWindow?.print();
            printWindow?.close();
        }, 400);
    };

    if (!show) return null;

    const canFollowUp =
        detailData?.status === "open" &&
        detailData?.disposisi_new_pemeliharaan?.at(-1)?.to_user?.external_user_id === user?.id;

    return (
        <div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
            onClick={onClose}
        >
            <div
                className="flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[calc(100vh-2rem)] overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header Modal */}
                <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#072448] via-[#0b3c68] to-[#005baa] px-5 py-3.5 text-white shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Icon icon="solar:clipboard-text-bold" width={20} className="shrink-0 text-blue-200" />
                        <div className="min-w-0">
                            <h3 className="text-sm sm:text-base font-bold truncate">
                                Detail Pemeliharaan {detailData?.code ? `#${detailData.code}` : ""}
                            </h3>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition shrink-0"
                        title="Tutup"
                    >
                        <Icon icon="solar:close-circle-bold" width={18} />
                    </button>
                </div>

                {/* Body Modal */}
                <div className="relative flex-1 overflow-y-auto p-4 sm:p-6 space-y-5" ref={printRef}>
                    {isLoading && !detailData ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-2.5 text-slate-400">
                            <Icon icon="solar:refresh-circle-bold" width={30} className="animate-spin text-[#005baa]" />
                            <span className="text-xs font-semibold">Memuat detail pemeliharaan...</span>
                        </div>
                    ) : (
                        <>
                            {isLoading && (
                                <div className="absolute inset-0 z-10 bg-white/60 backdrop-blur-[1px] flex items-center justify-center">
                                    <div className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-4 py-2.5 shadow-md text-xs font-semibold text-slate-700">
                                        <Icon icon="solar:refresh-circle-bold" width={16} className="animate-spin text-[#005baa]" />
                                        <span>Memperbarui data...</span>
                                    </div>
                                </div>
                            )}

                            <DetailPemeliharaan detailData={detailData} pelaporData={pelaporData} />

                            {detailData?.tipe === "non-bmn" ? (
                                <TableListBarangNonBmnSimpelBmn
                                    listBarangRusak={detailData?.barang_new_pemeliharaan_non_bmn}
                                />
                            ) : (
                                <TableListBarangSimpelBmn
                                    listBarangRusak={detailData?.barang_new_pemeliharaan}
                                />
                            )}

                            <ListDisposisiPemeliharaan
                                listDisposisi={listDisposisi}
                                ticketStatus={detailData?.status}
                            />

                            <PermintaanBarangPemeliharaan barangPengadaan={detailData?.pengadaan} />
                        </>
                    )}
                </div>

                {/* Footer Aksi */}
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-3.5 shrink-0 button-action">
                    <button
                        type="button"
                        onClick={() => setShowModalDisposisi(true)}
                        disabled={!canFollowUp || isLoading}
                        className="h-9 inline-flex items-center gap-1.5 rounded-xl bg-[#005baa] px-4 text-xs font-bold text-white shadow-2xs hover:bg-[#00448a] disabled:opacity-40 disabled:cursor-not-allowed transition"
                    >
                        <Icon icon="solar:pen-new-square-bold" width={15} />
                        <span>Lanjut Disposisi</span>
                    </button>
                    <button
                        type="button"
                        onClick={handlePrint}
                        disabled={isLoading || !detailData}
                        className="h-9 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-[#005baa]/40 hover:bg-blue-50/60 hover:text-[#005baa] disabled:opacity-40 transition"
                    >
                        <Icon icon="solar:printer-linear" width={15} />
                        <span>Cetak</span>
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-9 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                    >
                        <span>Tutup</span>
                    </button>
                </div>

                <ModalDisposisiPemeliharaan
                    show={showModalDisposisi}
                    onClose={() => setShowModalDisposisi(false)}
                    code={code}
                    updateDataDisposisi={() => {
                        setShowModalDisposisi(false);
                        getDetailPemeliharaan();
                        updateDataDisposisi?.();
                    }}
                />
            </div>
        </div>
    );
}
