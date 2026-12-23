"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";

export default function SidebarAdminSuper() {
    const pathname = usePathname();
    const { user } = useSelector((state: RootState) => state.auth);
    const isSuperadmin = user?.role?.level === "superadmin";

    const isActive = (path: string) =>
        pathname === path
            ? "bg-bpom-blue text-gray-100"
            : "hover:bg-gray-100 hover:text-black";

    // Urut alfabetis (A-Z): Dashboard, Data Aplikasi, Data User, Forum, Kunjungan, Laporan Eror, Log Auth, Notifikasi (+ Pengaturan di bawah)
    const menuItems = [
        { href: "/admin/super", icon: "apps", label: "Dashboard", tip: "Dashboard Admin", superOnly: false },
        { href: "/admin/super/sites", icon: "web", label: "Data Aplikasi", tip: "Data Aplikasi (Sites)", superOnly: true },
        { href: "/admin/super/users", icon: "supervised_user_circle", label: "Data User", tip: "Data User", superOnly: false },
        { href: "/admin/super/forum", icon: "forum", label: "Forum", tip: "Moderasi & Audit Forum", superOnly: true },
        { href: "/admin/super/activity", icon: "bar_chart", label: "Kunjungan", tip: "Statistik & Kunjungan Modul", superOnly: true },
        { href: "/admin/super/error-reports", icon: "report_gmailerrorred", label: "Laporan Eror", tip: "Laporan Eror", superOnly: true },
        { href: "/admin/super/auth-logs", icon: "history", label: "Log Auth", tip: "Log Auth", superOnly: true },
        { href: "/admin/super/notifikasi", icon: "notifications", label: "Notifikasi", tip: "Notifikasi Telegram", superOnly: false },
    ]
        .filter((item) => !item.superOnly || isSuperadmin)
        .sort((a, b) => a.label.localeCompare(b.label, "id"));

    return (
        <aside className="w-16 lg:w-52 bg-white flex flex-col items-center py-3 gap-2 shadow-xl px-2">
            <Link href="/" title="Kembali ke Halaman Utama" className="block transition-transform hover:scale-105 mb-2">
                <Image src="/assets/images/bpom.webp" alt="Icon BPOM" width={100} height={100} priority className="mx-auto w-16 h-auto p-2" />
            </Link>

            {menuItems.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    className={`flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive(item.href)}`}
                    data-tip={item.tip}
                >
                    <span className="material-symbols-outlined">{item.icon}</span>
                    <span className="hidden lg:block whitespace-nowrap">{item.label}</span>
                </Link>
            ))}

            <Link
                href="/admin/super/settings"
                className={`mt-auto flex gap-2 lg:w-full tooltip tooltip-right p-2 rounded-lg ${isActive("/admin/super/settings")}`}
                data-tip="Pengaturan"
            >
                <span className="material-symbols-outlined">settings</span>
                <span className="hidden lg:block whitespace-nowrap">Pengaturan</span>
            </Link>
        </aside>
    );
}
