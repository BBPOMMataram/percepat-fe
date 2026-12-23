"use client";
// Salinan khusus dashboard superadmin dari main/user-area/dashboard/Dashboard.tsx: boleh diubah tanpa memengaruhi dashboard user.

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { User } from "@/types/auth";
import { AlertTriangle, LayoutGrid, UserCog } from "lucide-react";
import OurAppsSuper, { ModuleStats } from "./OurAppsSuper";
import PaulaLiveSuper from "./PaulaLiveSuper";
import SiprovalSummarySuper from "./SiprovalSummarySuper";

export default function DashboardSuper({ user, charts }: { user: User | null; charts?: ReactNode }) {
    const [modulStats, setModulStats] = useState<ModuleStats | null>(null);

    const missingItems: string[] = [];
    const hasSignature = Boolean(user?.signature_path && String(user.signature_path).trim() !== "");
    if (!hasSignature) {
        missingItems.push("Tanda Tangan (TTD)");
    }

    const isEmployee = Boolean(user?.employee);
    const fungsiIdVal = user?.employee?.fungsi_id;
    const fungsiNameVal = (user?.employee?.fungsi?.name || "").trim();
    const hasValidFungsiId =
        fungsiIdVal !== null &&
        fungsiIdVal !== undefined &&
        String(fungsiIdVal).trim() !== "" &&
        Number(fungsiIdVal) > 0;
    const hasValidFungsiName =
        fungsiNameVal !== "" &&
        fungsiNameVal !== "-" &&
        fungsiNameVal.toLowerCase() !== "pilih fungsi";
    const hasFungsi = hasValidFungsiId && (fungsiNameVal === "" || hasValidFungsiName);
    if (isEmployee && !hasFungsi) {
        missingItems.push("Fungsi");
    }

    const showIncompleteWarning = missingItems.length > 0;
    const warningHref = !hasSignature && (!isEmployee || hasFungsi) ? "/profile#ttd" : "/profile";

    return (
        <div className="space-y-6">
            {/* Warning Card di paling atas: hanya muncul jika TTD atau Fungsi belum diisi */}
            {showIncompleteWarning && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 shadow-xs">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <AlertTriangle className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-amber-950">
                                Data Anda belum lengkap di Profile
                            </h3>
                            <p className="mt-0.5 text-xs text-amber-800">
                                Anda belum mengisi{" "}
                                <strong>{missingItems.join(" dan ")}</strong>. Silakan lengkapi data profil Anda agar seluruh fitur aplikasi dapat berjalan optimal.
                            </p>
                        </div>
                    </div>
                    <Link
                        href={warningHref}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
                    >
                        <UserCog className="h-3.5 w-3.5" />
                        Lengkapi di Profile →
                    </Link>
                </div>
            )}

            {/* Jumlah Aplikasi / Modul. Jumlah pegawai sudah ada di statistik superadmin (AdminSuper) */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Jumlah Aplikasi / Modul</span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <LayoutGrid className="h-4 w-4" />
                    </span>
                </div>
                <div className="mt-2.5 flex items-center gap-6">
                    <div>
                        <div className="text-2xl font-extrabold text-slate-900">
                            {modulStats !== null ? modulStats.internal : "-"}
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Internal
                        </span>
                    </div>
                    <div className="h-9 w-px bg-slate-200" />
                    <div>
                        <div className="text-2xl font-extrabold text-slate-900">
                            {modulStats !== null ? modulStats.external : "-"}
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                            Eksternal
                        </span>
                    </div>
                </div>
            </div>

            {/* Ringkasan kinerja SIPROVAL (kartu: semua akun; tabel rincian: peran SIPROVAL) */}
            <SiprovalSummarySuper user={user} />

            {/* Grafik statistik superadmin, di bawah semua kartu */}
            {charts}

            {/* Kegiatan Aula & Status Mobil Dinas (PAULA Live) */}
            <PaulaLiveSuper />

            {/* Daftar Modul / Aplikasi */}
            <OurAppsSuper user={user} onLoadedStats={setModulStats} />
        </div>
    );
}
