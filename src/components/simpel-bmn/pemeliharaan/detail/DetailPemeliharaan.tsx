import { Icon } from "@iconify/react";
import dayjs from "dayjs";

export default function DetailPemeliharaan({ detailData, pelaporData }: any) {
    const isOpen = detailData?.status === "open";

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#005baa]">
                        <Icon icon="solar:document-text-bold" width={18} />
                    </div>
                    <div>
                        <h2 className="text-sm sm:text-base font-bold text-slate-900">
                            Informasi Pemeliharaan
                        </h2>
                        <p className="text-[11px] text-slate-500">
                            Detail pengajuan dan identitas pelapor
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold uppercase text-slate-700 border border-slate-200/80">
                        {detailData?.tipe || "-"}
                    </span>
                    {isOpen ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-200/80">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            OPEN
                        </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-700 border border-rose-200/80">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            {(detailData?.status || "CLOSED").toUpperCase()}
                        </span>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 text-xs">
                <div>
                    <span className="text-[11px] font-medium text-slate-400 block">Kode Tiket</span>
                    <span className="font-mono font-bold text-[#005baa] text-sm">{detailData?.code || "-"}</span>
                </div>
                <div>
                    <span className="text-[11px] font-medium text-slate-400 block">Tanggal Lapor</span>
                    <span className="font-semibold text-slate-800">
                        {detailData?.created_at ? dayjs(detailData.created_at).format("DD MMM YYYY, HH:mm") : "-"}
                    </span>
                </div>
                <div>
                    <span className="text-[11px] font-medium text-slate-400 block">Kantor</span>
                    <span className="font-semibold text-slate-800">Balai Besar POM di Mataram</span>
                </div>
                <div>
                    <span className="text-[11px] font-medium text-slate-400 block">Pelapor</span>
                    <span className="font-semibold text-slate-800">{pelaporData?.name || detailData?.pelapor?.name || "-"}</span>
                </div>
                <div>
                    <span className="text-[11px] font-medium text-slate-400 block">Fungsi / Bidang</span>
                    <span className="font-semibold text-slate-800">{pelaporData?.employee?.fungsi?.name || "-"}</span>
                </div>
                <div>
                    <span className="text-[11px] font-medium text-slate-400 block">Email Pelapor</span>
                    <span className="font-medium text-slate-700 break-all">{pelaporData?.email || detailData?.pelapor?.email || "-"}</span>
                </div>
            </div>
        </div>
    );
}
