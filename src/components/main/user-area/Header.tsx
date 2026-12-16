"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { User } from "@/types/auth";
import dayjs from "@/utils/dayjs";
import NotificationBell from "@/components/simandalika/hero/NotificationBell";
import UserProfileDropdown from "@/components/common/UserProfileDropdown";

function getJabatanLabel(user: User | null): string {
    if (!user) return "";
    if (user.employee?.jabatan) return user.employee.jabatan;
    if (user.employee?.group_jabatan?.name) return user.employee.group_jabatan.name;
    if (user.student) return "Mahasiswa PKL";
    return user.role?.name || user.role?.level || "";
}

export default function HeaderUserArea({ user, callName }: { user: User | null, callName: string }) {
    const pathname = usePathname();
    const jabatan = getJabatanLabel(user);

    return (
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 px-3.5 sm:px-6 py-2.5 sm:py-3.5 bg-white/95 backdrop-blur-md shadow-xs border-b border-slate-100 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {/* Logo BPOM di mobile (karena sidebar kiri pindah ke bottom bar) */}
                <Link
                    href="/"
                    title="Kembali ke Halaman Utama"
                    className="md:hidden shrink-0 flex items-center justify-center rounded-xl p-1 hover:bg-slate-100 transition"
                >
                    <Image
                        src="/assets/images/bpom.webp"
                        alt="Icon BPOM"
                        width={32}
                        height={32}
                        priority
                        className="w-8 h-auto"
                    />
                </Link>

                <div className="min-w-0 flex-1">
                    <h2 className="text-sm sm:text-base md:text-lg font-bold text-gray-800 truncate leading-tight">
                        {(() => {
                            const hour = dayjs().hour();
                            const greeting =
                                hour < 12 ? "Selamat pagi" :
                                    hour < 15 ? "Selamat siang" :
                                        hour < 18 ? "Selamat sore" :
                                            "Selamat malam";
                            const fullName = `${user?.employee?.gelar_depan ? user?.employee?.gelar_depan + ". " : ""}${user?.name || ""}${user?.employee?.gelar_belakang ? ", " + user?.employee?.gelar_belakang : ""}`;
                            return `${greeting}, ${callName || fullName}`;
                        })()}
                    </h2>
                    <p className="text-[11px] sm:text-xs font-medium text-gray-500 truncate mt-0.5">
                        {jabatan || "-"}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
                <Link
                    href="/settings"
                    title="Pengaturan"
                    aria-label="Pengaturan"
                    className={`md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                        pathname === "/settings"
                            ? "border-[#005baa] bg-blue-50 text-[#005baa]"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                >
                    <span className="material-symbols-outlined text-[20px]">settings</span>
                </Link>
                <NotificationBell />
                <UserProfileDropdown user={user} size={36} />
            </div>
        </header>
    );
}
