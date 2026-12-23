"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";

export default function SidebarAdminSuper() {
    const pathname = usePathname();
    const { user } = useSelector((state: RootState) => state.auth);
    // menu Data Aplikasi hanya untuk superadmin (admin Best Employee juga bisa membuka /admin/super)
    const isSuperadmin = user?.role?.level === "superadmin";

    const isActive = (path: string) => pathname === path ?
        "bg-bpom-blue text-gray-100" :
        "hover:bg-gray-100 hover:text-black";

    return (
        <aside className="w-16 lg:w-52 bg-white flex flex-col items-center py-3 gap-4 shadow-xl px-2">
            <Link href="/" title="Kembali ke Halaman Utama" className="block transition-transform hover:scale-105">
                <Image src="/assets/images/bpom.webp" alt="Icon BPOM" width={100} height={100} priority className="mx-auto w-16 h-auto p-2" />
            </Link>
            <Link href={'/admin/super'} className={`flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive('/admin/super')}`} data-tip="Dashboard Admin">
                <span className="material-symbols-outlined">
                    apps
                </span>
                <span className="hidden lg:block whitespace-nowrap">Dashboard</span>
            </Link>
            <Link href={'/admin/super/users'} className={`flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive('/admin/super/users')}`} data-tip="Data User">
                <span className="material-symbols-outlined">
                    supervised_user_circle
                </span>
                <span className="hidden lg:block whitespace-nowrap">Data User</span>
            </Link>
            {isSuperadmin && (
                <>
                    <Link href={'/admin/super/sites'} className={`flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive('/admin/super/sites')}`} data-tip="Data Aplikasi (Sites)">
                        <span className="material-symbols-outlined">
                            web
                        </span>
                        <span className="hidden lg:block whitespace-nowrap">Data Aplikasi</span>
                    </Link>
                    <Link href={'/admin/super/error-reports'} className={`flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive('/admin/super/error-reports')}`} data-tip="Laporan Eror">
                        <span className="material-symbols-outlined">
                            report_gmailerrorred
                        </span>
                        <span className="hidden lg:block whitespace-nowrap">Laporan Eror</span>
                    </Link>
                    <Link href={'/admin/super/auth-logs'} className={`flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive('/admin/super/auth-logs')}`} data-tip="Log Auth">
                        <span className="material-symbols-outlined">
                            history
                        </span>
                        <span className="hidden lg:block whitespace-nowrap">Log Auth</span>
                    </Link>
                    <Link href={'/admin/super/activity'} className={`flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive('/admin/super/activity')}`} data-tip="Aktivitas & Kunjungan">
                        <span className="material-symbols-outlined">
                            bar_chart
                        </span>
                        <span className="hidden lg:block whitespace-nowrap">Aktivitas</span>
                    </Link>
                </>
            )}
            <Link href={'/admin/super/notifikasi'} className={`flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive('/admin/super/notifikasi')}`} data-tip="Notifikasi Telegram">
                <span className="material-symbols-outlined">
                    notifications
                </span>
                <span className="hidden lg:block whitespace-nowrap">Notifikasi</span>
            </Link>

            <Link href={'/admin/super/settings'} className={`mt-auto flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive('/admin/super/settings')}`} data-tip="Settings">
                <span className="material-symbols-outlined">
                    settings
                </span>
                <span className="hidden lg:block whitespace-nowrap">Settings</span>
            </Link>
        </aside >
    );
}
