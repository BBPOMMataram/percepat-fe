"use client";

import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import NotificationBell from "@/components/simandalika/hero/NotificationBell";
import UserProfileDropdown from "@/components/common/UserProfileDropdown";

export default function PaulaNavbar() {
    const { user } = useSelector((state: RootState) => state.auth);

    return (
        <header className="h-20 bg-white/80 backdrop-blur-md border-b border-slate-200 flex items-center justify-end px-6 md:px-8 shadow-sm z-10 sticky top-0">
            {user ? (
                <div className="flex items-center gap-4">
                    <NotificationBell />
                    <UserProfileDropdown user={user} size={40} />
                </div>
            ) : (
                <div className="h-10 w-48 bg-slate-100 rounded-xl animate-pulse"></div>
            )}
        </header>
    );
}
