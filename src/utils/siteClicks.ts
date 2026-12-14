const DEDUP_WINDOW_MS = 10_000;

function getAuthUrl(): string {
    return (process.env.NEXT_PUBLIC_BACKEND_URL_AUTH || "http://localhost:8000").replace(/\/+$/, "");
}

function markTracked(key: string): void {
    try {
        sessionStorage.setItem(`bpom_site_track:${key}`, String(Date.now()));
    } catch {
        // ignore storage errors
    }
}

function wasRecentlyTracked(key: string): boolean {
    try {
        const raw = sessionStorage.getItem(`bpom_site_track:${key}`);
        if (!raw) return false;
        return Date.now() - Number(raw) < DEDUP_WINDOW_MS;
    } catch {
        return false;
    }
}

/**
 * Catat klik pada card aplikasi (baik internal maupun eksternal).
 * Menggunakan keepalive: true agar request tetap terkirim meski langsung navigasi/buka tab baru.
 */
export function trackSiteClick(siteId?: number, slug?: string): void {
    if (!siteId || typeof window === "undefined") return;

    const cleanSlug = (slug || "").replace(/^\/+/, "").split("/")[0].toLowerCase();
    if (cleanSlug) {
        markTracked(`slug:${cleanSlug}`);
    }

    const url = `${getAuthUrl()}/api/site/${siteId}/click`;
    fetch(url, {
        method: "POST",
        keepalive: true,
        credentials: "include",
    }).catch(() => {});
}

/**
 * Catat kunjungan langsung ke route modul internal (misal akses via URL/bookmark).
 * Otomatis dilewati jika baru saja dihitung oleh klik card dalam 10 detik terakhir.
 */
export function trackSiteVisitByPath(pathname: string): void {
    if (!pathname || typeof window === "undefined") return;

    const firstSeg = pathname.replace(/^\/+/, "").split("/")[0].toLowerCase();
    if (!firstSeg) return;

    // Abaikan route non-modul portal utama
    const ignored = new Set([
        "dashboard",
        "our-apps",
        "profile",
        "notification",
        "settings",
        "login",
        "register",
        "admin",
        "unauthorized",
        "api",
    ]);
    if (ignored.has(firstSeg)) return;

    // Cegah double-count jika baru saja klik card atau sudah dihitung di sesi navigasi ini
    if (wasRecentlyTracked(`slug:${firstSeg}`)) return;
    markTracked(`slug:${firstSeg}`);

    const url = `${getAuthUrl()}/api/site/visit`;
    fetch(url, {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: firstSeg }),
        credentials: "include",
    }).catch(() => {});
}
