"use client";
// Salinan khusus dashboard superadmin dari main/user-area/our-apps/OurApps.tsx: boleh diubah tanpa memengaruhi dashboard user.

import { AppData } from "@/types/app-data";
import { User } from "@/types/auth";
import api from "@/utils/api";
import { useEffect, useMemo, useState } from "react";
import CardAppSuper from "./CardAppSuper";
import { getSiteLinkKind, isFullUrl } from "@/utils/siteHelpers";

// Skeleton saat loading, biar tidak muncul teks "Loading..." mentah
const CardSkeleton = () => (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="h-1.5 w-full animate-pulse bg-gray-200" />
        <div className="flex flex-col gap-3 p-5">
            <div className="flex items-start gap-3">
                <div className="h-14 w-14 shrink-0 animate-pulse rounded-xl bg-gray-200" />
                <div className="flex-1 space-y-2 pt-1">
                    <div className="h-4 w-3/4 animate-pulse rounded bg-gray-200" />
                    <div className="h-3 w-1/3 animate-pulse rounded bg-gray-100" />
                </div>
            </div>
            <div className="space-y-2">
                <div className="h-3 w-full animate-pulse rounded bg-gray-100" />
                <div className="h-3 w-5/6 animate-pulse rounded bg-gray-100" />
            </div>
            <div className="mt-2 h-10 w-full animate-pulse rounded-xl bg-gray-200" />
        </div>
    </div>
);

export interface ModuleStats {
    total: number;
    internal: number;
    external: number;
}

export default function OurAppsSuper({
    user,
    onLoadedStats,
}: {
    user: User | null;
    onLoadedStats?: (stats: ModuleStats) => void;
}) {
    const [dataApp, setDataApp] = useState<AppData[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [query, setQuery] = useState("");

    const fetchAppData = async () => {
        try {
            const { data } = await api(process.env.NEXT_PUBLIC_BACKEND_URL_AUTH + "/api/site");
            const list: AppData[] = data.data || [];
            setDataApp(list);
            const external = list.filter((app) => isFullUrl(app.link)).length;
            const internal = list.length - external;
            onLoadedStats?.({ total: list.length, internal, external });
        } catch (error) {
            console.log("Error fetching app data:", error);
        }
        setIsLoading(false);
    };

    useEffect(() => {
        setIsLoading(true);
        fetchAppData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleOptimisticClick = (siteId: number) => {
        setDataApp((prev) =>
            prev.map((app) =>
                app.id === siteId ? { ...app, clicks: Number(app.clicks || 0) + 1 } : app
            )
        );
    };

    const adminApps = user?.sites ?? [];
    const isAdmin = user?.role?.level == "admin" && adminApps.length > 0;
    const isSuperadmin = user?.role?.level === "superadmin";
    const managedApps = adminApps.map(
        (adminApp) => dataApp.find((app) => app.id === adminApp.id) ?? adminApp
    );

    const filteredApps = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return dataApp;
        return dataApp.filter(
            (app) =>
                (app.name ?? "").toLowerCase().includes(q) ||
                (app.desc ?? "").toLowerCase().includes(q) ||
                (app.expanation_name ?? "").toLowerCase().includes(q) ||
                (app.link ?? "").toLowerCase().includes(q) ||
                (app.pic ?? "").toLowerCase().includes(q)
        );
    }, [dataApp, query]);

    const internalApps = useMemo(
        () => filteredApps.filter((app) => getSiteLinkKind(app.link) === "internal"),
        [filteredApps]
    );

    // URL lengkap milik bbpommataram.id (mis. https://appbaru.bbpommataram.id)
    const bpomDomainApps = useMemo(
        () => filteredApps.filter((app) => getSiteLinkKind(app.link) === "bpom-domain"),
        [filteredApps]
    );

    // URL lengkap di luar bbpommataram.id
    const externalApps = useMemo(
        () => filteredApps.filter((app) => getSiteLinkKind(app.link) === "external"),
        [filteredApps]
    );

    return (
        <div className="flex flex-col gap-6">
            {isAdmin && (
                <div className="rounded-2xl bg-white p-6 shadow md:p-8">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-4">
                        <div>
                            <h2 className="text-lg font-bold text-gray-900 md:text-xl">
                                Aplikasi yang Anda Kelola
                            </h2>
                            <p className="mt-0.5 text-sm text-gray-500">
                                Akses panel administrator untuk aplikasi berikut.
                            </p>
                        </div>
                        <span className="rounded-full bg-gray-900 px-3 py-1 text-xs font-semibold text-white">
                            {adminApps.length} aplikasi
                        </span>
                    </div>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                        {managedApps.map((app, index) => (
                            <CardAppSuper
                                key={app.id ?? index}
                                appData={app}
                                isAdmin={true}
                                onAppClick={handleOptimisticClick}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* CARD 1 (ATAS): APLIKASI INTERNAL */}
            <div className="rounded-2xl bg-white p-6 shadow md:p-8">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h2 className="text-lg font-bold text-gray-900 md:text-xl">
                                Aplikasi Internal
                            </h2>
                            {!isLoading && (
                                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                    {internalApps.length} modul
                                </span>
                            )}
                        </div>
                        <p className="mt-0.5 text-sm text-gray-500">
                            Kumpulan modul internal terintegrasi BBPOM di Mataram.
                        </p>
                    </div>

                    <div className="relative w-full sm:w-64">
                        <svg
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M21 21l-4.35-4.35M17 10a7 7 0 11-14 0 7 7 0 0114 0z"
                            />
                        </svg>
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Cari aplikasi..."
                            className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2 pl-9 pr-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-gray-400 focus:bg-white focus:outline-none"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {isLoading
                        ? Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)
                        : internalApps.map((app, index) => (
                              <CardAppSuper
                                  key={app.id ?? index}
                                  appData={app}
                                  isSuperadmin={isSuperadmin}
                                  onAppClick={handleOptimisticClick}
                              />
                          ))}
                </div>

                {!isLoading && internalApps.length === 0 && (
                    <div className="py-10 text-center">
                        <p className="text-sm font-medium text-gray-700">
                            {dataApp.length === 0
                                ? "Belum ada aplikasi internal yang terdaftar."
                                : `Tidak ada aplikasi internal yang cocok dengan "${query}".`}
                        </p>
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery("")}
                                className="mt-2 text-sm font-semibold text-sky-600 hover:underline"
                            >
                                Reset pencarian
                            </button>
                        )}
                    </div>
                )}
            </div>

            {/* CARD 2 (TENGAH): APLIKASI BBPOM DOMAIN / SUBDOMAIN TERINTEGRASI */}
            {(isLoading || bpomDomainApps.length > 0 || (query.trim() !== "" && dataApp.some((app) => getSiteLinkKind(app.link) === "bpom-domain"))) && (
                <div className="rounded-2xl bg-white p-6 shadow md:p-8">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                        <div>
                            <div className="flex items-center gap-2.5">
                                <h2 className="text-lg font-bold text-gray-900 md:text-xl">
                                    Aplikasi BBPOM (Domain Terintegrasi)
                                </h2>
                                {!isLoading && (
                                    <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                                        {bpomDomainApps.length} aplikasi
                                    </span>
                                )}
                            </div>
                            <p className="mt-0.5 text-sm text-gray-500">
                                Aplikasi BBPOM di Mataram pada domain/subdomain bbpommataram.id (dibuka di tab baru).
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                        {isLoading
                            ? Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={i} />)
                            : bpomDomainApps.map((app, index) => (
                                  <CardAppSuper
                                      key={app.id ?? index}
                                      appData={app}
                                      isSuperadmin={isSuperadmin}
                                      onAppClick={handleOptimisticClick}
                                  />
                              ))}
                    </div>

                    {!isLoading && bpomDomainApps.length === 0 && (
                        <div className="py-10 text-center">
                            <p className="text-sm font-medium text-gray-700">
                                {`Tidak ada aplikasi BBPOM yang cocok dengan "${query}".`}
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* CARD 3 (BAWAH): APLIKASI EKSTERNAL */}
            <div className="rounded-2xl bg-white p-6 shadow md:p-8">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h2 className="text-lg font-bold text-gray-900 md:text-xl">
                                Aplikasi Eksternal
                            </h2>
                            {!isLoading && (
                                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                    {externalApps.length} aplikasi
                                </span>
                            )}
                        </div>
                        <p className="mt-0.5 text-sm text-gray-500">
                            Tautan aplikasi dan layanan di luar domain bbpommataram.id.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {isLoading
                        ? Array.from({ length: 2 }).map((_, i) => <CardSkeleton key={i} />)
                        : externalApps.map((app, index) => (
                              <CardAppSuper
                                  key={app.id ?? index}
                                  appData={app}
                                  isSuperadmin={isSuperadmin}
                                  onAppClick={handleOptimisticClick}
                              />
                          ))}
                </div>

                {!isLoading && externalApps.length === 0 && (
                    <div className="py-10 text-center">
                        <p className="text-sm font-medium text-gray-700">
                            {dataApp.length === 0
                                ? "Belum ada aplikasi eksternal yang terdaftar."
                                : `Tidak ada aplikasi eksternal yang cocok dengan "${query}".`}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
