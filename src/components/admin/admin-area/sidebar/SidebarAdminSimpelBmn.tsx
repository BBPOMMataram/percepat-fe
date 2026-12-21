"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SidebarAdminSimpelBmn() {
    const pathname = usePathname();

    const isActive = (path: string) =>
        pathname === path
            ? "bg-bpom-blue text-gray-100"
            : "hover:bg-gray-100 hover:text-black text-slate-700";

    return (
        <aside className="w-16 lg:w-52 bg-white flex flex-col items-center py-3 gap-3 shadow-xl px-2 shrink-0">
            <Link
                href="/"
                title="Kembali ke Halaman Utama SI MANDALIKA"
                className="block transition-transform hover:scale-105"
            >
                <Image
                    src="/assets/images/bpom.webp"
                    alt="Icon BPOM"
                    width={100}
                    height={100}
                    priority
                    className="mx-auto w-14 h-auto p-1.5"
                />
            </Link>

            <div className="hidden lg:block w-full text-center border-b border-slate-100 pb-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#005baa]">
                    Admin SIMPEL-BMN
                </p>
            </div>

            <Link
                href="/admin/simpel-bmn"
                className={`flex items-center gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg text-sm font-medium transition ${isActive("/admin/simpel-bmn")}`}
                data-tip="Dasbor"
            >
                <span className="material-symbols-outlined text-[20px]">dashboard</span>
                <span className="hidden lg:block whitespace-nowrap">Dasbor</span>
            </Link>

            <Link
                href="/admin/simpel-bmn/barang"
                className={`flex items-center gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg text-sm font-medium transition ${isActive("/admin/simpel-bmn/barang")}`}
                data-tip="Data Barang BMN"
            >
                <span className="material-symbols-outlined text-[20px]">inventory_2</span>
                <span className="hidden lg:block whitespace-nowrap">Barang</span>
            </Link>

            <Link
                href="/admin/simpel-bmn/pemeliharaan"
                className={`flex items-center gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg text-sm font-medium transition ${isActive("/admin/simpel-bmn/pemeliharaan")}`}
                data-tip="Pemeliharaan"
            >
                <span className="material-symbols-outlined text-[20px]">build</span>
                <span className="hidden lg:block whitespace-nowrap">Pemeliharaan</span>
            </Link>

            <Link
                href="/admin/simpel-bmn/laporan"
                className={`flex items-center gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg text-sm font-medium transition ${isActive("/admin/simpel-bmn/laporan")}`}
                data-tip="Laporan"
            >
                <span className="material-symbols-outlined text-[20px]">description</span>
                <span className="hidden lg:block whitespace-nowrap">Laporan</span>
            </Link>

            <Link
                href="/simpel-bmn"
                className="mt-auto flex items-center gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition border border-slate-200/80"
                data-tip="Buka Halaman User SIMPEL-BMN"
            >
                <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                <span className="hidden lg:block whitespace-nowrap">Halaman User</span>
            </Link>
        </aside>
    );
}
