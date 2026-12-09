import { Icon } from "@iconify/react";
import Image from "next/image";

export default function TableListBarangSimpelBmn({ listBarangRusak }: any) {
    return (
        <div className="space-y-2.5">
            <div className="flex items-center gap-2">
                <Icon icon="solar:box-minimalistic-bold" width={17} className="text-[#005baa]" />
                <h2 className="text-sm font-bold text-slate-800">Daftar Barang BMN</h2>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/90 text-slate-700 font-semibold text-[11px] uppercase tracking-wider">
                                <th className="px-3.5 py-2.5 text-center w-10">NO</th>
                                <th className="px-3.5 py-2.5">NAMA BARANG</th>
                                <th className="px-3.5 py-2.5 whitespace-nowrap">KODE / NUP</th>
                                <th className="px-3.5 py-2.5">KELUHAN</th>
                                <th className="px-3.5 py-2.5 text-center">FOTO BUKTI</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {!listBarangRusak || listBarangRusak.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-8 text-center text-slate-400">
                                        Belum ada data barang rusak.
                                    </td>
                                </tr>
                            ) : (
                                listBarangRusak.map((item: any, index: number) => (
                                    <tr key={item.id ?? index} className="hover:bg-slate-50/60 transition-colors">
                                        <td className="px-3.5 py-3 text-center font-mono text-slate-500">{index + 1}</td>
                                        <td className="px-3.5 py-3 font-semibold text-slate-900">
                                            {item.barang?.nama || "-"}
                                        </td>
                                        <td className="px-3.5 py-3 whitespace-nowrap">
                                            <span className="inline-flex rounded-md bg-blue-50/80 px-2 py-0.5 text-[11px] font-mono font-semibold text-[#005baa] border border-blue-100">
                                                {item.barang?.kode || "-"} / {item.barang?.nup ?? "-"}
                                            </span>
                                        </td>
                                        <td className="px-3.5 py-3 text-slate-700">
                                            {item.keluhan || "-"}
                                        </td>
                                        <td className="px-3.5 py-3 text-center">
                                            {item.foto_bukti ? (
                                                <Image
                                                    src={item.foto_bukti}
                                                    alt={`Foto bukti ${item.barang?.nama || "barang"}`}
                                                    width={100}
                                                    height={100}
                                                    priority
                                                    className="mx-auto w-24 h-auto rounded-lg border border-slate-200 object-cover"
                                                />
                                            ) : (
                                                <span className="text-[11px] text-slate-400">Tidak ada gambar</span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
