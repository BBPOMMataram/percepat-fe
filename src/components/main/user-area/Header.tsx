"use client";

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
    const jabatan = getJabatanLabel(user);

    return (
        <header className="flex justify-between items-center px-3 sm:px-6 py-2.5 sm:py-4 bg-white shadow-xs border-b border-slate-100">
            <div className="min-w-0 pr-2">
                <h2 className="text-sm sm:text-base md:text-lg font-bold text-gray-800 truncate max-w-[160px] sm:max-w-xs md:max-w-none">
                    {(() => {
                        const hour = dayjs().hour();
                        const greeting =
                            hour < 12 ? "Selamat pagi" :
                                hour < 15 ? "Selamat siang" :
                                    hour < 18 ? "Selamat sore" :
                                        "Selamat malam";
                        const fullName = `${user?.employee?.gelar_depan ? user?.employee?.gelar_depan + ". " : ""}${user?.name}${user?.employee?.gelar_belakang ? ", " + user?.employee?.gelar_belakang : ""}`;
                        return `${greeting}, ${callName || fullName}`;
                    })()}
                </h2>
                <p className="text-[11px] sm:text-xs font-medium text-gray-500 truncate">
                    {jabatan || "-"}
                </p>
            </div>

            <div className="flex items-center gap-4">
                <NotificationBell />
                <UserProfileDropdown user={user} size={36} />
            </div>
        </header>
    );
}
