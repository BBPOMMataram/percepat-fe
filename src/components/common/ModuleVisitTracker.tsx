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

function sendLeaveBeacon(visitId: number, lastPath: string) {
    if (!visitId) return;
    const url = `${getAuthUrl()}/api/activity/leave`;
    const body = JSON.stringify({ visit_id: visitId, path: lastPath });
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
    const lastPathRef = useRef<string>("/");

    useEffect(() => {
        if (!pathname) return;

        // 1. Pertahankan penghitung clicks pada tabel sites
        const firstSeg = pathname.replace(/^\/+/, "").split("/")[0].toLowerCase();
        if (firstSeg && firstSeg !== lastSegRef.current) {
            lastSegRef.current = firstSeg;
            trackSiteVisitByPath(pathname);
        }

        // 2. Pelacakan sesi aktivitas khusus modul aplikasi (masuk, sub-halaman, keluar, durasi)
        const nextModule = resolveModuleKey(pathname);
        const prevModule = activeModuleRef.current;
        const prevVisitId = activeVisitIdRef.current;
        const prevPath = lastPathRef.current;

        if (!nextModule) {
            if (prevVisitId) {
                sendLeaveBeacon(prevVisitId, prevPath);
                activeVisitIdRef.current = null;
                activeModuleRef.current = null;
            }
            return;
        }

        if (nextModule === prevModule && prevVisitId) {
            lastPathRef.current = pathname;
            fetch(`${getAuthUrl()}/api/activity/heartbeat`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ visit_id: prevVisitId, path: pathname }),
            }).catch(() => {});
            return;
        }

        // Pindah ke modul baru -> tutup sesi modul sebelumnya menggunakan path terakhir modul sebelumnya
        if (prevVisitId) {
            sendLeaveBeacon(prevVisitId, prevPath);
            activeVisitIdRef.current = null;
        }

        activeModuleRef.current = nextModule;
        lastPathRef.current = pathname;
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

    // Tutup sesi aktif saat user menutup tab / berpindah tab / meninggalkan halaman
    useEffect(() => {
        const handleLeave = () => {
            const visitId = activeVisitIdRef.current;
            if (!visitId) return;
            sendLeaveBeacon(visitId, lastPathRef.current);
            activeVisitIdRef.current = null;
            activeModuleRef.current = null;
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === "hidden") {
                handleLeave();
            }
        };

        window.addEventListener("pagehide", handleLeave);
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => {
            window.removeEventListener("pagehide", handleLeave);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, []);

    return null;
}
