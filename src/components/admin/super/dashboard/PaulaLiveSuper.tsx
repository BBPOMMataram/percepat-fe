"use client";
// Salinan khusus dashboard superadmin dari main/user-area/dashboard/PaulaLiveWidget.tsx: boleh diubah tanpa memengaruhi dashboard user.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import api from "@/utils/axios";
import {
    ArrowRight,
    Building2,
    CalendarClock,
    Car,
    CheckCircle2,
    Clock,
    MapPin,
    RefreshCw,
    Wrench,
} from "lucide-react";

interface AulaEventRaw {
    id?: number;
    nama_kegiatan: string;
    tanggal_pinjam: string;
    waktu_mulai: string;
    waktu_selesai: string;
    aula: string;
    fungsi_pengusul?: string | null;
    penanggung_jawab?: string | null;
}

interface AulaEventParsed extends AulaEventRaw {
    dateYmd: string;
    startHHMM: string;
    endHHMM: string;
    startMs: number;
    endMs: number;
}

interface MasterMobil {
    id: number;
    nama: string;
    plat_nomor?: string | null;
    kapasitas?: string | number | null;
    status?: string | null;
}

interface MobilTripRaw {
    id: number;
    kendaraan: string;
    tujuan_dinas?: string | null;
    tujuan_lokasi?: string | null;
    tanggal_pinjam: string;
    tanggal_kembali?: string | null;
    waktu_mulai?: string | null;
    waktu_selesai?: string | null;
    waktu_realisasi_keluar?: string | null;
    waktu_realisasi_kembali?: string | null;
    driver?: string | null;
    penanggung_jawab?: string | null;
    fungsi_pengusul?: string | null;
}

type MobilStatusKind = "out" | "available" | "maintenance";

interface MobilStatusRow {
    mobil: MasterMobil;
    statusKind: MobilStatusKind;
    activeTrip: MobilTripRaw | null;
    upcomingTodayTrip: MobilTripRaw | null;
    lastReturnedTodayTrip: MobilTripRaw | null;
    jamKeluarLabel: string | null;
    jamKembaliLabel: string | null;
    isEstimatedReturn: boolean;
}

function toLocalYMD(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function extractYMD(raw?: string | null): string {
    if (!raw) return "";
    const str = String(raw).trim();
    const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? "" : toLocalYMD(d);
}

function extractHHMM(raw?: string | null): string {
    if (!raw) return "";
    const str = String(raw).trim();
    const timeMatch = str.match(/(\d{2}):(\d{2})/);
    if (timeMatch) return `${timeMatch[1]}:${timeMatch[2]}`;
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return "";
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatDateBadge(ymd: string, todayYmd: string, tomorrowYmd: string, yesterdayYmd: string): string {
    if (ymd === todayYmd) return "Hari ini";
    if (ymd === tomorrowYmd) return "Besok";
    if (ymd === yesterdayYmd) return "Kemarin";
    const [y, m, d] = ymd.split("-").map(Number);
    if (!y || !m || !d) return ymd;
    return new Date(y, m - 1, d).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function formatRealTimestamp(iso: string, todayYmd: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return extractHHMM(iso) ? `${extractHHMM(iso)} WITA` : "-";
    const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const ymd = toLocalYMD(d);
    if (ymd === todayYmd) return `${hhmm} WITA`;
    const shortDate = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
    return `${shortDate}, ${hhmm} WITA`;
}

function formatShortDate(ymd: string): string {
    const [y, m, d] = ymd.split("-").map(Number);
    if (!y || !m || !d) return ymd;
    return new Date(y, m - 1, d).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function matchesVehicle(mobil: MasterMobil, kendaraan?: string | null): boolean {
    const k = (kendaraan || "").trim().toLowerCase();
    const mName = (mobil.nama || "").trim().toLowerCase();
    const mPlat = (mobil.plat_nomor || "").trim().toLowerCase();
    if (!k || !mName) return false;
    if (k === mName || k.includes(mName) || mName.includes(k)) return true;
    if (mPlat && k.includes(mPlat)) return true;
    return false;
}

function AulaBadge({ aula }: { aula?: string }) {
    const isBesar = (aula || "").toLowerCase() === "besar";
    return (
        <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                isBesar
                    ? "bg-indigo-100 text-indigo-700"
                    : "bg-purple-100 text-purple-700"
            }`}
        >
            Aula {isBesar ? "Besar" : "Kecil"}
        </span>
    );
}

export default function PaulaLiveSuper() {
    const paulaUrl = process.env.NEXT_PUBLIC_BACKEND_URL_PAULA || "";

    const [aulaEvents, setAulaEvents] = useState<AulaEventRaw[]>([]);
    const [mobils, setMobils] = useState<MasterMobil[]>([]);
    const [mobilTrips, setMobilTrips] = useState<MobilTripRaw[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    const fetchPaulaLive = useCallback(
        async (silent = false) => {
            if (!paulaUrl) {
                setIsLoading(false);
                return;
            }
            if (silent) setIsRefreshing(true);
            else setIsLoading(true);

            try {
                const [aulaRes, mobilsRes, tripsRes] = await Promise.allSettled([
                    api.get(`${paulaUrl}/api/paula/kalender`),
                    api.get(`${paulaUrl}/api/paula/mobils`),
                    api.get(`${paulaUrl}/api/paula/mobil/kalender`),
                ]);

                if (aulaRes.status === "fulfilled") {
                    const data = aulaRes.value.data?.data ?? aulaRes.value.data;
                    setAulaEvents(Array.isArray(data) ? data : []);
                }
                if (mobilsRes.status === "fulfilled") {
                    const data = mobilsRes.value.data?.data ?? mobilsRes.value.data;
                    setMobils(Array.isArray(data) ? data : []);
                }
                if (tripsRes.status === "fulfilled") {
                    const data = tripsRes.value.data?.data ?? tripsRes.value.data;
                    setMobilTrips(Array.isArray(data) ? data : []);
                }
                setNowMs(Date.now());
            } catch (err) {
                console.error("Gagal memuat status live PAULA:", err);
            } finally {
                setIsLoading(false);
                setIsRefreshing(false);
            }
        },
        [paulaUrl]
    );

    useEffect(() => {
        fetchPaulaLive(false);
        const clockTimer = setInterval(() => setNowMs(Date.now()), 60_000);
        return () => clearInterval(clockTimer);
    }, [fetchPaulaLive]);

    const nowDate = useMemo(() => new Date(nowMs), [nowMs]);
    const todayYmd = useMemo(() => toLocalYMD(nowDate), [nowDate]);
    const tomorrowYmd = useMemo(() => {
        const d = new Date(nowDate);
        d.setDate(d.getDate() + 1);
        return toLocalYMD(d);
    }, [nowDate]);
    const yesterdayYmd = useMemo(() => {
        const d = new Date(nowDate);
        d.setDate(d.getDate() - 1);
        return toLocalYMD(d);
    }, [nowDate]);

    // === 1. KALKULASI KEGIATAN AULA (SAAT INI + 1 SEBELUMNYA + 1 SETELAHNYA) ===
    const aulaTimeline = useMemo(() => {
        const parsed: AulaEventParsed[] = [];
        for (const ev of aulaEvents) {
            const dateYmd = extractYMD(ev.tanggal_pinjam);
            const startHHMM = extractHHMM(ev.waktu_mulai) || "00:00";
            const endHHMM = extractHHMM(ev.waktu_selesai) || "23:59";
            if (!dateYmd) continue;

            const startMs = new Date(`${dateYmd}T${startHHMM}:00`).getTime();
            const endMs = new Date(`${dateYmd}T${endHHMM}:00`).getTime();
            if (Number.isNaN(startMs) || Number.isNaN(endMs)) continue;

            parsed.push({
                ...ev,
                dateYmd,
                startHHMM,
                endHHMM,
                startMs,
                endMs,
            });
        }

        parsed.sort((a, b) => (a.startMs !== b.startMs ? a.startMs - b.startMs : a.endMs - b.endMs));

        const currentEvents = parsed.filter((ev) => ev.startMs <= nowMs && nowMs < ev.endMs);
        const pastEvents = parsed.filter((ev) => ev.endMs <= nowMs);
        const upcomingEvents = parsed.filter((ev) => ev.startMs > nowMs);

        const previousEvent = pastEvents.length > 0 ? pastEvents[pastEvents.length - 1] : null;
        const nextEvent = upcomingEvents.length > 0 ? upcomingEvents[0] : null;

        return { currentEvents, previousEvent, nextEvent };
    }, [aulaEvents, nowMs]);

    // === 2. KALKULASI STATUS MOBIL DINAS (AVAILABLE VS SEDANG KELUAR) ===
    const mobilStatuses = useMemo<MobilStatusRow[]>(() => {
        const rows: MobilStatusRow[] = mobils.map((mobil) => {
            const relatedTrips = mobilTrips.filter((t) => matchesVehicle(mobil, t.kendaraan));

            // 1. Cek realisasi Gate Out yang belum kembali (paling akurat dari Pos Security)
            const gateOutTrip = relatedTrips
                .filter((t) => Boolean(t.waktu_realisasi_keluar) && !t.waktu_realisasi_kembali)
                .sort(
                    (a, b) =>
                        new Date(b.waktu_realisasi_keluar || 0).getTime() -
                        new Date(a.waktu_realisasi_keluar || 0).getTime()
                )[0];

            // 2. Cek jadwal disetujui yang aktif saat ini & belum tercatat kembali
            const scheduledActiveTrip = relatedTrips.find((t) => {
                if (t.waktu_realisasi_kembali) return false;
                const startYmd = extractYMD(t.tanggal_pinjam);
                const endYmd = extractYMD(t.tanggal_kembali) || startYmd;
                if (!startYmd || todayYmd < startYmd || todayYmd > endYmd) return false;

                const startHHMM = extractHHMM(t.waktu_mulai) || "00:00";
                const endHHMM = extractHHMM(t.waktu_selesai);
                const startMs = new Date(`${startYmd}T${startHHMM}:00`).getTime();
                const endMs = endHHMM ? new Date(`${endYmd}T${endHHMM}:00`).getTime() : null;

                if (startYmd === endYmd) {
                    return nowMs >= startMs && (endMs === null || nowMs <= endMs);
                }
                if (todayYmd === startYmd) return nowMs >= startMs;
                if (todayYmd === endYmd) return endMs === null || nowMs <= endMs;
                return true;
            });

            // 3. Jadwal berikutnya hari ini (jika sedang tersedia)
            const upcomingTodayTrip = relatedTrips
                .filter((t) => {
                    if (t.waktu_realisasi_keluar || t.waktu_realisasi_kembali) return false;
                    const startYmd = extractYMD(t.tanggal_pinjam);
                    if (startYmd !== todayYmd) return false;
                    const startHHMM = extractHHMM(t.waktu_mulai) || "00:00";
                    const startMs = new Date(`${startYmd}T${startHHMM}:00`).getTime();
                    return startMs > nowMs;
                })
                .sort((a, b) => (extractHHMM(a.waktu_mulai) || "").localeCompare(extractHHMM(b.waktu_mulai) || ""))[0] || null;

            // 4. Riwayat kembali hari ini (jika baru pulang)
            const lastReturnedTodayTrip = relatedTrips
                .filter((t) => t.waktu_realisasi_kembali && extractYMD(t.waktu_realisasi_kembali) === todayYmd)
                .sort(
                    (a, b) =>
                        new Date(b.waktu_realisasi_kembali || 0).getTime() -
                        new Date(a.waktu_realisasi_kembali || 0).getTime()
                )[0] || null;

            const activeTrip = gateOutTrip || scheduledActiveTrip || null;
            const rawStatus = (mobil.status || "").toLowerCase();

            let statusKind: MobilStatusKind = "available";
            if (activeTrip || rawStatus === "dipinjam") {
                statusKind = "out";
            } else if (rawStatus === "perbaikan" || rawStatus === "rusak" || rawStatus === "servis") {
                statusKind = "maintenance";
            }

            let jamKeluarLabel: string | null = null;
            let jamKembaliLabel: string | null = null;
            let isEstimatedReturn = false;

            if (activeTrip) {
                const startYmd = extractYMD(activeTrip.tanggal_pinjam);
                const endYmd = extractYMD(activeTrip.tanggal_kembali);

                if (activeTrip.waktu_realisasi_keluar) {
                    jamKeluarLabel = formatRealTimestamp(activeTrip.waktu_realisasi_keluar, todayYmd);
                } else {
                    const hhmm = extractHHMM(activeTrip.waktu_mulai);
                    if (hhmm) {
                        jamKeluarLabel =
                            startYmd && startYmd !== todayYmd
                                ? `${formatShortDate(startYmd)}, ${hhmm} WITA`
                                : `${hhmm} WITA`;
                    } else if (startYmd) {
                        jamKeluarLabel = formatShortDate(startYmd);
                    }
                }

                if (activeTrip.waktu_realisasi_kembali) {
                    jamKembaliLabel = formatRealTimestamp(activeTrip.waktu_realisasi_kembali, todayYmd);
                } else {
                    const endHHMM = extractHHMM(activeTrip.waktu_selesai);
                    if (endHHMM) {
                        isEstimatedReturn = true;
                        jamKembaliLabel =
                            endYmd && endYmd !== todayYmd
                                ? `${formatShortDate(endYmd)}, ${endHHMM} WITA`
                                : `${endHHMM} WITA`;
                    } else if (endYmd && endYmd !== startYmd) {
                        isEstimatedReturn = true;
                        jamKembaliLabel = formatShortDate(endYmd);
                    }
                }
            }

            return {
                mobil,
                statusKind,
                activeTrip,
                upcomingTodayTrip,
                lastReturnedTodayTrip,
                jamKeluarLabel,
                jamKembaliLabel,
                isEstimatedReturn,
            };
        });

        // Urutkan: Sedang Keluar dulu agar langsung terlihat, lalu Tersedia, lalu Perbaikan
        const rank: Record<MobilStatusKind, number> = { out: 0, available: 1, maintenance: 2 };
        return rows.sort((a, b) => {
            if (rank[a.statusKind] !== rank[b.statusKind]) return rank[a.statusKind] - rank[b.statusKind];
            return (a.mobil.nama || "").localeCompare(b.mobil.nama || "");
        });
    }, [mobils, mobilTrips, todayYmd, nowMs]);

    const mobilCounts = useMemo(() => {
        return {
            available: mobilStatuses.filter((m) => m.statusKind === "available").length,
            out: mobilStatuses.filter((m) => m.statusKind === "out").length,
            maintenance: mobilStatuses.filter((m) => m.statusKind === "maintenance").length,
        };
    }, [mobilStatuses]);

    if (!paulaUrl) return null;

    return (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {/* ======================================================= */}
            {/* CARD 1: KEGIATAN AULA (SAAT INI + SEBELUM + SESUDAH)    */}
            {/* ======================================================= */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between">
                <div>
                    {/* Header Card Aula */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#005baa]">
                                <Building2 className="h-4.5 w-4.5" />
                            </span>
                            <div>
                                <h2 className="text-sm font-extrabold text-slate-900">Kegiatan Aula</h2>
                                <p className="text-[11px] text-slate-500">
                                    Highlight kegiatan saat ini, sebelumnya, &amp; setelahnya
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => fetchPaulaLive(true)}
                                disabled={isRefreshing}
                                title="Segarkan jadwal aula & mobil"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition cursor-pointer"
                            >
                                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
                            </button>
                            <Link
                                href="/paula/aula/kegiatan"
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-blue-50 hover:text-[#005baa] transition"
                            >
                                Jadwal
                                <ArrowRight className="h-3 w-3" />
                            </Link>
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="space-y-2.5">
                            <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                            <div className="h-20 animate-pulse rounded-xl bg-blue-50/70" />
                            <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                        </div>
                    ) : (
                        <div className="space-y-2.5">
                            {/* 1 ACARA SEBELUMNYA */}
                            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                        Acara Sebelumnya
                                    </span>
                                    {aulaTimeline.previousEvent && (
                                        <AulaBadge aula={aulaTimeline.previousEvent.aula} />
                                    )}
                                </div>
                                {aulaTimeline.previousEvent ? (
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                                        <p className="text-xs font-bold text-slate-700 line-clamp-1">
                                            {aulaTimeline.previousEvent.nama_kegiatan}
                                        </p>
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 shrink-0">
                                            <Clock className="h-3 w-3" />
                                            {formatDateBadge(
                                                aulaTimeline.previousEvent.dateYmd,
                                                todayYmd,
                                                tomorrowYmd,
                                                yesterdayYmd
                                            )}
                                            , {aulaTimeline.previousEvent.startHHMM} - {aulaTimeline.previousEvent.endHHMM}
                                        </span>
                                    </div>
                                ) : (
                                    <p className="text-xs italic text-slate-400">
                                        Belum ada kegiatan sebelumnya.
                                    </p>
                                )}
                            </div>

                            {/* HIGHLIGHT KEGIATAN SAAT INI */}
                            {aulaTimeline.currentEvents.length > 0 ? (
                                <div className="space-y-2">
                                    {aulaTimeline.currentEvents.map((ev, idx) => (
                                        <div
                                            key={`${ev.dateYmd}-${ev.startHHMM}-${ev.aula}-${idx}`}
                                            className="rounded-xl border-2 border-[#005baa]/40 bg-gradient-to-r from-blue-50 via-sky-50/70 to-white px-4 py-3 shadow-xs"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                                                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#005baa] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-ping" />
                                                    Sedang Berlangsung
                                                </span>
                                                <AulaBadge aula={ev.aula} />
                                            </div>
                                            <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                                                {ev.nama_kegiatan}
                                            </h3>
                                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#005baa]">
                                                <span className="inline-flex items-center gap-1">
                                                    <Clock className="h-3.5 w-3.5" />
                                                    {ev.startHHMM} - {ev.endHHMM} WITA
                                                </span>
                                                {(ev.penanggung_jawab || ev.fungsi_pengusul) && (
                                                    <span className="text-[11px] font-medium text-slate-600">
                                                        • PJ: {ev.penanggung_jawab || ev.fungsi_pengusul}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 px-4 py-3">
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                            Saat Ini
                                        </span>
                                        <span className="text-[11px] font-bold text-emerald-700">
                                            Aula Tersedia
                                        </span>
                                    </div>
                                    <p className="text-xs font-semibold text-emerald-950">
                                        Tidak ada kegiatan yang sedang berlangsung di aula saat ini.
                                    </p>
                                </div>
                            )}

                            {/* 1 ACARA SETELAHNYA */}
                            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 px-3.5 py-2.5">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                                        <CalendarClock className="h-3 w-3" />
                                        Acara Berikutnya
                                    </span>
                                    {aulaTimeline.nextEvent && (
                                        <AulaBadge aula={aulaTimeline.nextEvent.aula} />
                                    )}
                                </div>
                                {aulaTimeline.nextEvent ? (
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                                        <p className="text-xs font-bold text-slate-800 line-clamp-1">
                                            {aulaTimeline.nextEvent.nama_kegiatan}
                                        </p>
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 shrink-0">
                                            <Clock className="h-3 w-3" />
                                            {formatDateBadge(
                                                aulaTimeline.nextEvent.dateYmd,
                                                todayYmd,
                                                tomorrowYmd,
                                                yesterdayYmd
                                            )}
                                            , {aulaTimeline.nextEvent.startHHMM} - {aulaTimeline.nextEvent.endHHMM}
                                        </span>
                                    </div>
                                ) : (
                                    <p className="text-xs italic text-slate-400">
                                        Belum ada kegiatan terjadwal berikutnya.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ======================================================= */}
            {/* CARD 2: STATUS MOBIL DINAS (AVAILABLE / SEDANG KELUAR)  */}
            {/* ======================================================= */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between">
                <div>
                    {/* Header Card Mobil */}
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                <Car className="h-4.5 w-4.5" />
                            </span>
                            <div>
                                <h2 className="text-sm font-extrabold text-slate-900">Status Mobil Dinas</h2>
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                                    <span className="inline-flex items-center gap-1 text-emerald-700">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                        {mobilCounts.available} Tersedia
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-rose-600">
                                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                                        {mobilCounts.out} Sedang Keluar
                                    </span>
                                    {mobilCounts.maintenance > 0 && (
                                        <span className="inline-flex items-center gap-1 text-amber-700">
                                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                            {mobilCounts.maintenance} Perbaikan
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <Link
                            href="/paula/mobil/jadwal"
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 transition shrink-0"
                        >
                            Jadwal Mobil
                            <ArrowRight className="h-3 w-3" />
                        </Link>
                    </div>

                    {isLoading ? (
                        <div className="space-y-2.5">
                            <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                            <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                            <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                        </div>
                    ) : mobilStatuses.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-xs text-slate-400">
                            Belum ada data kendaraan dinas terdaftar.
                        </div>
                    ) : (
                        <div className="space-y-2 max-h-[268px] overflow-y-auto pr-1">
                            {mobilStatuses.map((item) => {
                                const {
                                    mobil,
                                    statusKind,
                                    activeTrip,
                                    upcomingTodayTrip,
                                    lastReturnedTodayTrip,
                                    jamKeluarLabel,
                                    jamKembaliLabel,
                                    isEstimatedReturn,
                                } = item;

                                return (
                                    <div
                                        key={mobil.id}
                                        className={`rounded-xl border px-3.5 py-2.5 transition ${
                                            statusKind === "out"
                                                ? "border-rose-200 bg-rose-50/40"
                                                : statusKind === "maintenance"
                                                ? "border-amber-200 bg-amber-50/40"
                                                : "border-slate-200/80 bg-slate-50/50"
                                        }`}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="min-w-0 flex items-center gap-2">
                                                <span className="text-xs font-extrabold text-slate-900 truncate">
                                                    {mobil.nama}
                                                </span>
                                                {mobil.plat_nomor && (
                                                    <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 shrink-0">
                                                        {mobil.plat_nomor}
                                                    </span>
                                                )}
                                            </div>

                                            {statusKind === "out" ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-200 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-700 shrink-0">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" />
                                                    Sedang Keluar
                                                </span>
                                            ) : statusKind === "maintenance" ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800 shrink-0">
                                                    <Wrench className="h-3 w-3" />
                                                    Perbaikan
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700 shrink-0">
                                                    <CheckCircle2 className="h-3 w-3" />
                                                    Tersedia
                                                </span>
                                            )}
                                        </div>

                                        {/* Detail Tujuan & Jam Keluar/Kembali saat Sedang Keluar */}
                                        {statusKind === "out" && activeTrip && (
                                            <div className="mt-1.5 space-y-1 text-[11px]">
                                                <div className="flex items-start gap-1.5 text-slate-700">
                                                    <MapPin className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />
                                                    <span className="leading-snug">
                                                        <strong className="text-slate-900">
                                                            {activeTrip.tujuan_dinas || "Tugas Dinas"}
                                                        </strong>
                                                        {activeTrip.tujuan_lokasi
                                                            ? ` • ${activeTrip.tujuan_lokasi}`
                                                            : ""}
                                                        {activeTrip.driver ? ` (Driver: ${activeTrip.driver})` : ""}
                                                    </span>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-slate-600 pl-5">
                                                    {jamKeluarLabel && (
                                                        <span className="inline-flex items-center gap-1 text-rose-700">
                                                            <Clock className="h-3 w-3" />
                                                            Keluar: {jamKeluarLabel}
                                                        </span>
                                                    )}
                                                    {jamKembaliLabel && (
                                                        <span className="inline-flex items-center gap-1 text-slate-600">
                                                            <Clock className="h-3 w-3" />
                                                            {isEstimatedReturn ? "Est. Kembali" : "Kembali"}: {jamKembaliLabel}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Info Tambahan untuk Mobil Tersedia */}
                                        {statusKind === "available" && upcomingTodayTrip && (
                                            <p className="mt-1 text-[11px] text-slate-500 line-clamp-1">
                                                Jadwal hari ini:{" "}
                                                <strong className="text-slate-700">
                                                    {extractHHMM(upcomingTodayTrip.waktu_mulai) || "-"} WITA
                                                </strong>{" "}
                                                • {upcomingTodayTrip.tujuan_dinas || upcomingTodayTrip.tujuan_lokasi}
                                            </p>
                                        )}
                                        {statusKind === "available" && !upcomingTodayTrip && lastReturnedTodayTrip && (
                                            <p className="mt-1 text-[11px] text-emerald-700/90">
                                                Kembali dari dinas pukul{" "}
                                                <strong>
                                                    {formatRealTimestamp(
                                                        lastReturnedTodayTrip.waktu_realisasi_kembali!,
                                                        todayYmd
                                                    )}
                                                </strong>
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
