"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import { ShieldCheck, User as UserIcon } from "lucide-react";
import type { RootState } from "@/redux/store";
import type { User } from "@/types/auth";
import { getUserPhotoUrl } from "@/utils/userPhoto";
import LogoutBtn from "@/components/main/LogoutBtn";

function formatFullName(user: User): string {
    const depan = user.employee?.gelar_depan ? `${user.employee.gelar_depan}. ` : "";
    const belakang = user.employee?.gelar_belakang ? `, ${user.employee.gelar_belakang}` : "";
    return `${depan}${user.name}${belakang}`.trim();
}

function formatJabatan(user: User): string {
    if (user.employee?.jabatan) return user.employee.jabatan;
    if (user.employee?.group_jabatan?.name) return user.employee.group_jabatan.name;
    if (user.student) return "Mahasiswa PKL";
    return user.role?.name || user.role?.level || "-";
}

function formatUnitKerja(user: User): string {
    if (user.employee?.unit_kerja) return user.employee.unit_kerja;
    if (user.student?.university) return user.student.university;
    return "BBPOM di Mataram";
}

export default function UserProfileDropdown({
    user: userProp,
    size = 36,
}: {
    user?: User | null;
    size?: number;
}) {
    const reduxUser = useSelector((state: RootState) => state.auth.user);
    const activeUser = userProp ?? reduxUser;
    const [open, setOpen] = useState(false);
    const wrapRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onClickOutside = (e: MouseEvent) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const onEsc = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        document.addEventListener("mousedown", onClickOutside);
        window.addEventListener("keydown", onEsc);
        return () => {
            document.removeEventListener("mousedown", onClickOutside);
            window.removeEventListener("keydown", onEsc);
        };
    }, [open]);

    if (!activeUser) return null;

    const nama = formatFullName(activeUser);
    const jabatan = formatJabatan(activeUser);
    const unitKerja = formatUnitKerja(activeUser);
    const isSuperadmin = String(activeUser.role?.level || "").toLowerCase() === "superadmin";

    return (
        <div ref={wrapRef} className="relative inline-flex items-center">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-label="Menu Profil"
                aria-expanded={open}
                className="flex items-center justify-center rounded-full ring-2 ring-slate-200/80 hover:ring-blue-500/60 transition cursor-pointer overflow-hidden bg-slate-100 shrink-0"
                style={{ width: size, height: size }}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={getUserPhotoUrl(activeUser.photo_path)}
                    alt={nama}
                    width={size}
                    height={size}
                    className="w-full h-full object-cover"
                    onError={(event) => {
                        event.currentTarget.src = "/assets/images/noimage.webp";
                    }}
                />
            </button>

            {open && (
                <div className="absolute right-0 top-full mt-2.5 z-50 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl text-left">
                    {/* Identitas dari database: Nama, Jabatan, Unit Kerja (BBPOM di Mataram) */}
                    <div className="px-3 py-2.5 border-b border-slate-100 space-y-0.5">
                        <p className="text-xs font-bold text-slate-900 leading-snug break-words">
                            {nama}
                        </p>
                        <p className="text-[11px] font-medium text-slate-600 leading-snug break-words">
                            {jabatan}
                        </p>
                        <p className="text-[11px] font-semibold text-[#005baa] leading-snug break-words">
                            {unitKerja}
                        </p>
                    </div>

                    {/* Menu Aksi */}
                    <div className="pt-1.5 space-y-1">
                        <Link
                            href="/dashboard"
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                        >
                            <UserIcon className="h-4 w-4 text-slate-500" />
                            <span>Profile</span>
                        </Link>
                        {isSuperadmin && (
                            <Link
                                href="/admin/super"
                                onClick={() => setOpen(false)}
                                className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#005baa] hover:bg-blue-50 transition"
                            >
                                <ShieldCheck className="h-4 w-4 text-[#005baa]" />
                                <span>Panel Super Admin</span>
                            </Link>
                        )}
                        <div className="px-1 pt-1 border-t border-slate-100">
                            <LogoutBtn />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
