"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackSiteVisitByPath } from "@/utils/siteClicks";

export default function ModuleVisitTracker() {
    const pathname = usePathname();
    const lastSegRef = useRef<string>("");

    useEffect(() => {
        if (!pathname) return;
        const firstSeg = pathname.replace(/^\/+/, "").split("/")[0].toLowerCase();
        if (!firstSeg || firstSeg === lastSegRef.current) return;
        lastSegRef.current = firstSeg;
        trackSiteVisitByPath(pathname);
    }, [pathname]);

    return null;
}
