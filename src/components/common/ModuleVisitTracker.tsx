"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackSiteVisitByPath } from "@/utils/siteClicks";

// Hanya catat modul aplikasi saja (abaikan Beranda, User Area, Admin Super, dan Auth)
const IGNORED_SEGMENTS = new Set([
    "login",
    "register",
    "forgot-password",
    "unauthorized",
    "api",
    "dashboard",
    "our-apps",
    "forum",
    "report-error",
    "notification",
    "profile",
    "settings",
]);

function getAuthUrl(): string {
    return (process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000").replace(/\/+$/, "");
}

function resolveModuleKey(pathname: string): string | null {
    const clean = pathname.replace(/^\/+/, "");
    // Abaikan Beranda ("/")
    if (!clean) return null;
    const parts = clean.split("/").filter(Boolean);
    const first = (parts[0] || "").toLowerCase();
    if (!first || IGNORED_SEGMENTS.has(first)) return null;
    if (first === "admin") {
        const second = (parts[1] || "").toLowerCase();
        // Abaikan Admin Super (/admin atau /admin/super/*), tetap catat admin modul aplikasi lain
        if (!second || second === "super") return null;
        return `admin-${second}`;
    }
    return first;
}

function sendLeaveBeacon(visitId: number) {
    if (!visitId) return;
    const url = `${getAuthUrl()}/api/activity/leave`;
    const body = JSON.stringify({ visit_id: visitId });
    try {
        fetch(url, {
            method: "POST",
            keepalive: true,
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body,
        }).catch(() => {});
    } catch {
        // ignore
    }
}

export default function ModuleVisitTracker() {
    const pathname = usePathname();
    const lastSegRef = useRef<string>("");
    const activeModuleRef = useRef<string | null>(null);
    const activeVisitIdRef = useRef<number | null>(null);

    useEffect(() => {
        if (!pathname) return;

        // 1. Pertahankan penghitung clicks pada tabel sites
        const firstSeg = pathname.replace(/^\/+/, "").split("/")[0].toLowerCase();
        if (firstSeg && firstSeg !== lastSegRef.current) {
            lastSegRef.current = firstSeg;
            trackSiteVisitByPath(pathname);
        }

        // 2. Pelacakan sesi per modul:
        //    - Selama masih di dalam modul yang sama (walau ganti sub-path), JANGAN catat keluar / buat baris baru.
        //    - Saat keluar dari modul (pindah modul lain / ke Beranda / tutup tab), baru catat keluar.
        //    - Jika nanti masuk lagi setelah keluar, baru tercatat sebagai 1 baris sesi baru.
        const nextModule = resolveModuleKey(pathname);
        const prevModule = activeModuleRef.current;
        const prevVisitId = activeVisitIdRef.current;

        if (!nextModule) {
            if (prevVisitId) {
                sendLeaveBeacon(prevVisitId);
                activeVisitIdRef.current = null;
                activeModuleRef.current = null;
            }
            return;
        }

        if (nextModule === prevModule && prevVisitId) {
            // Masih di modul yang sama -> tetap lanjutkan sesi aktif tanpa keluar
            return;
        }

        // Pindah ke modul berbeda -> tutup sesi modul sebelumnya
        if (prevVisitId) {
            sendLeaveBeacon(prevVisitId);
            activeVisitIdRef.current = null;
        }

        activeModuleRef.current = nextModule;
        let cancelled = false;

        fetch(`${getAuthUrl()}/api/activity/enter`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path: pathname, access_type: "internal" }),
        })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (!cancelled && data?.ok && data?.visit_id) {
                    activeVisitIdRef.current = Number(data.visit_id);
                }
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [pathname]);

    // Tutup sesi aktif hanya saat user benar-benar menutup / meninggalkan tab (pagehide),
    // bukan saat berpindah tab sebentar (visibilitychange) agar sesi di modul tidak terpotong.
    useEffect(() => {
        const handlePageHide = () => {
            const visitId = activeVisitIdRef.current;
            if (!visitId) return;
            sendLeaveBeacon(visitId);
            activeVisitIdRef.current = null;
            activeModuleRef.current = null;
        };

        window.addEventListener("pagehide", handlePageHide);
        return () => {
            window.removeEventListener("pagehide", handlePageHide);
        };
    }, []);

    return null;
}
