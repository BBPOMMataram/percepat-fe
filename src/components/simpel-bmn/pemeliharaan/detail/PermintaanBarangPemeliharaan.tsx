import { Icon } from "@iconify/react";

export default function PermintaanBarangPemeliharaan({ barangPengadaan }: any) {
    if (!barangPengadaan || barangPengadaan.length === 0) return null;

    return (
        <div className="space-y-2.5">
            <div className="flex items-center gap-2">
                <Icon icon="solar:cart-large-2-bold" width={17} className="text-[#005baa]" />
                <h2 className="text-sm font-bold text-slate-800">
                    Permintaan Pengadaan Barang ({barangPengadaan.length})
                </h2>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs">
                <ul className="divide-y divide-slate-100 text-xs">
                    {barangPengadaan.map((item: any, i: number) => (
                        <li key={item.id ?? i} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-blue-50 text-[10px] font-bold text-[#005baa]">
                                    {i + 1}
                                </span>
                                <span className="font-semibold text-slate-800">{item.name}</span>
                            </div>
                            {(item.qty || item.satuan) && (
                                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 shrink-0">
                                    {item.qty} {item.satuan}
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
