import { getAuthStorageUrl } from "@/utils/userPhoto";

/** Logo default bila site belum punya logo. */
export const DEFAULT_SITE_LOGO = "/assets/images/bpom.webp";
/** Domain milik BBPOM di Mataram (termasuk seluruh subdomain-nya). */
export const BPOM_ROOT_DOMAIN = "bbpommataram.id";

/** true bila link berupa URL lengkap (diawali http:// atau https://). */
export const isFullUrl = (link?: string | null): boolean => /^https?:\/\//i.test((link ?? "").trim());

/**
 * true bila URL lengkap tersebut milik bbpommataram.id (domain utama / subdomain).
 * Dicek dari hostname, bukan `includes`, agar `https://evil.com/?bbpommataram.id` tidak dianggap milik BBPOM.
 */
export const isBpomDomainUrl = (link?: string | null): boolean => {
    if (!isFullUrl(link)) return false;
    try {
        const host = new URL((link ?? "").trim()).hostname.toLowerCase();
        return host === BPOM_ROOT_DOMAIN || host.endsWith(`.${BPOM_ROOT_DOMAIN}`);
    } catch {
        return false;
    }
};

export type SiteLinkKind = "internal" | "bpom-domain" | "external";

/** Kategori link: path internal Next.js, domain/subdomain BBPOM, atau domain luar. */
export const getSiteLinkKind = (link?: string | null): SiteLinkKind => {
    if (!isFullUrl(link)) return "internal";
    return isBpomDomainUrl(link) ? "bpom-domain" : "external";
};

export interface ResolvedSiteLink {
    /** href final yang aman dipakai di <a>/<Link>. */
    href: string;
    /** slug path internal tanpa "/" di depan (kosong untuk URL lengkap). */
    slug: string;
    /** true bila link adalah URL lengkap → buka di tab baru dengan <a>. */
    isFullUrl: boolean;
    /** true bila URL lengkap di luar bbpommataram.id → tampilkan badge "Eksternal". */
    isExternalDomain: boolean;
}

/**
 * Resolusi link kartu aplikasi.
 * - URL lengkap (http/https) → dipakai apa adanya (tidak pernah diprefix "/").
 * - Path internal (/simanris, percepat-new) → dinormalisasi menjadi "/slug", atau "/admin/slug" bila isAdmin.
 */
export const resolveSiteLink = (link?: string | null, options: { isAdmin?: boolean } = {}): ResolvedSiteLink => {
    const raw = (link ?? "").trim();

    if (isFullUrl(raw)) {
        return {
            href: raw,
            slug: "",
            isFullUrl: true,
            isExternalDomain: !isBpomDomainUrl(raw),
        };
    }

    const slug = raw.replace(/^\/+/, "");
    return {
        href: options.isAdmin ? `/admin/${slug}` : `/${slug}`,
        slug,
        isFullUrl: false,
        isExternalDomain: false,
    };
};

/**
 * Resolusi URL logo site.
 * - kosong → logo default BPOM
 * - logo bawaan `noimage.svg` → salinan lokal di percepat-fe
 * - `/storage/...` (relatif atau absolut) → diarahkan ke origin Auth-BPOM (NEXT_PUBLIC_BACKEND_URL_AUTH)
 * - URL http(s) lain → apa adanya
 * - path statis lain (`/assets/...`, `/images/...`) → dipastikan diawali "/"
 */
export const resolveSiteLogo = (logoPath?: string | null): string => {
    const raw = (logoPath ?? "").trim();
    if (!raw) return DEFAULT_SITE_LOGO;

    if (/(^|\/)images\/noimage\.svg$/i.test(raw)) return "/assets/images/noimage.svg";

    if (raw.startsWith("data:image/") || raw.startsWith("blob:")) return raw;

    try {
        if (isFullUrl(raw)) {
            return new URL(raw).pathname.startsWith("/storage/") ? getAuthStorageUrl(raw, DEFAULT_SITE_LOGO) : raw;
        }
        if (raw.startsWith("/storage/") || raw.startsWith("storage/")) {
            return getAuthStorageUrl(raw.startsWith("/") ? raw : `/${raw}`, DEFAULT_SITE_LOGO);
        }
    } catch {
        return DEFAULT_SITE_LOGO;
    }

    return raw.startsWith("/") ? raw : `/${raw}`;
};
