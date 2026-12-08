"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useDispatch, useSelector } from "react-redux";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import type { MotionValue } from "framer-motion";
import { getUser } from "@/features/authSlice";
import type { AppDispatch, RootState } from "@/redux/store";
import { simanrisApi, setSimanrisActorHeaders } from "../lib/simanrisApi";
import type { MasterOptionsData, OverviewData, SimanrisPublicSummary } from "../types";
import { LiquidBackground, LiquidGlassDefs } from "./liquid-glass";

// ============================================================================
// MOTION CURVES & ANIMATION HELPERS
// ============================================================================
const EASE_SNAPPY = [0.16, 1, 0.3, 1] as const;

function AnimatedNumber({ value }: { value: number }) {
  const shouldReduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(shouldReduceMotion ? value : 0);

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayValue(value);
      return;
    }
    let start = 0;
    const end = value;
    if (end === 0) {
      setDisplayValue(0);
      return;
    }
    const duration = 1000;
    const stepTime = 16;
    const totalSteps = duration / stepTime;
    const increment = end / totalSteps;

    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setDisplayValue(end);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.floor(start));
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [value, shouldReduceMotion]);

  return <span>{displayValue}</span>;
}

// Kata-kata menyala bertahap saat di-scroll (gaya pernyataan singkat seperti landing SIPROVAL).
function ScrubWord({
  word,
  progress,
  range,
  highlight,
}: {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
  highlight: boolean;
}) {
  const opacity = useTransform(progress, range, [0.25, 1]);
  const y = useTransform(progress, range, [6, 0]);
  return (
    <motion.span
      style={{ opacity, y }}
      className={`inline-block mr-[0.28em] ${highlight ? "text-[#9fd0ff]" : "text-white"}`}
    >
      {word}
    </motion.span>
  );
}

function WordScrub({
  text,
  highlightWords,
}: {
  text: string;
  highlightWords: string[];
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 85%", "end 45%"],
  });
  const words = text.split(" ");
  const highlightSet = new Set(highlightWords.map((w) => w.toLowerCase()));

  return (
    <p
      ref={ref}
      className="text-2xl sm:text-3xl md:text-4xl lg:text-[42px] font-bold leading-[1.32] tracking-[-0.025em] font-['Montserrat',sans-serif]"
    >
      {words.map((word, i) => {
        const start = i / words.length;
        const end = Math.min(1, start + 1.6 / words.length);
        const clean = word.replace(/[.,]/g, "").toLowerCase();
        return (
          <ScrubWord
            key={`${word}-${i}`}
            word={word}
            progress={scrollYProgress}
            range={[start, end]}
            highlight={highlightSet.has(clean)}
          />
        );
      })}
    </p>
  );
}

/** Bentuk ringkasan publik ke OverviewData agar komponen KPI landing tidak berubah. */
function publicSummaryToOverview(summary: SimanrisPublicSummary): OverviewData {
  return {
    period: summary.period,
    batch: summary.published_at
      ? {
          id: 0,
          file_name: "Dataset kompilasi terpublikasi",
          source_type: "master_compilation",
          published_at: summary.published_at,
          reconciliation_summary: null,
        }
      : null,
    total_rows: summary.total_records,
    total_records: summary.total_records,
    unique_risk_codes: 0,
    duplicate_candidates: 0,
    inherent_high: summary.inherent_high,
    residual_high: summary.residual_high,
    functions_count: summary.functions_count,
    categories_count: summary.categories_count,
    data_quality_issues: 0,
    warning_issues_count: 0,
    error_issues_count: 0,
    rtp_count: 0,
    positive_risks_count: 0,
    data_status: summary.total_records > 0 ? "published" : "empty",
  };
}

export function SimanrisLandingView() {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);
  const shouldReduceMotion = useReducedMotion();

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [masterOptions, setMasterOptions] = useState<MasterOptionsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  // Refraksi SVG hanya dinyalakan di Chromium modern; browser lama memakai kaca biasa.
  const [refract, setRefract] = useState<boolean>(false);

  // Scroll Target Refs for Parallax & Progressive Flow
  const containerRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);

  // Global Page Scroll Progress
  const { scrollYProgress } = useScroll();

  // Hero Section Parallax
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const heroWatermarkY = useTransform(
    heroScroll,
    [0, 1],
    shouldReduceMotion ? ["0%", "0%"] : ["0%", "28%"]
  );
  const heroVisualY = useTransform(
    heroScroll,
    [0, 1],
    shouldReduceMotion ? ["0%", "0%"] : ["0%", "14%"]
  );
  const heroContentOpacity = useTransform(
    heroScroll,
    [0, 0.85],
    [1, 0.25]
  );

  // Load authenticated user info for actor headers & header chip
  useEffect(() => {
    if (!user) {
      void dispatch(getUser());
    }
  }, [dispatch, user]);

  useEffect(() => {
    if (user) {
      setSimanrisActorHeaders({
        id: user.id ?? null,
        name: user.name ?? null,
        email: user.email ?? null,
      });
    }
  }, [user]);

  // Landing bersifat publik: KPI diambil dari ringkasan agregat tanpa login
  // (GET /public/summary). Master options hanya tersedia bila sudah login.
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [summary, masterData] = await Promise.all([
        simanrisApi.getPublicSummary(),
        simanrisApi.getMasterOptions().catch(() => null),
      ]);
      setOverview(publicSummaryToOverview(summary));
      if (masterData) setMasterOptions(masterData);
    } catch (err) {
      console.error("Gagal memuat data ringkasan SIMANRIS:", err);
      setError("Gagal menyinkronkan data ringkasan real-time dari server SIMANRIS.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, []);

  useEffect(() => {
    try {
      const legacy = document.documentElement.classList.contains("legacy-win");
      const chromium = /Chrome\/\d+/.test(navigator.userAgent);
      const reduced = window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
      const supported =
        typeof CSS !== "undefined" &&
        CSS.supports("backdrop-filter", "url(#lg-refract) blur(1px)");
      setRefract(!legacy && chromium && supported && !reduced);
    } catch {
      setRefract(false);
    }
  }, []);

  const userDisplayName = user?.name || user?.email || "Pengguna Terotentikasi";

  return (
    <div
      ref={containerRef}
      className={`relative min-h-screen text-white selection:bg-white selection:text-[#004281] overflow-x-hidden font-['Plus_Jakarta_Sans',sans-serif] ${refract ? "lg-refract-on" : ""}`}
    >
      <LiquidGlassDefs />
      <LiquidBackground />

      {/* Top Scroll Indicator */}
      <motion.div
        className="fixed top-0 left-0 right-0 h-[2.5px] bg-[#9fd0ff] z-50 origin-left"
        style={{ scaleX: scrollYProgress }}
      />

      {/* =========================================================================
          TOP NAVBAR
      ========================================================================= */}
      <header className="sticky top-0 z-40 w-full px-3 sm:px-6 pt-3 pointer-events-none">
        <div className="lg-glass lg-refract pointer-events-auto relative mx-auto flex h-16 max-w-7xl items-center justify-between rounded-2xl px-4 sm:px-6">
          {/* Brand & Emblem */}
          <Link
            href="/simanris"
            className="group flex items-center gap-3 transition-opacity hover:opacity-95"
          >
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/95 p-1.5 border border-white/70 shadow-sm transition-colors">
              <Image
                src="/assets/images/bpom_without_label.webp"
                alt="Logo BBPOM di Mataram"
                width={34}
                height={34}
                className="h-full w-auto object-contain"
                priority
              />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-white font-['Montserrat',sans-serif]">
                  SIMANRIS
                </span>
                <span className="rounded bg-white/15 px-2 py-0.5 text-[9px] font-bold text-white border border-white/30 uppercase tracking-wider font-['Montserrat',sans-serif]">
                  BBPOM Mataram
                </span>
              </div>
              <span className="text-[11px] font-medium text-white/80 tracking-wide">
                Risk Management Intelligence
              </span>
            </div>
          </Link>

          {/* Desktop Nav Items */}
          <nav className="hidden md:flex items-center gap-8 text-[13px] font-medium text-white/80">
            <a
              href="#beranda"
              className="text-white font-bold transition-colors"
            >
              Beranda
            </a>
            <a
              href="#alur"
              className="hover:text-white transition-colors"
            >
              Cara Kerja
            </a>
            <a
              href="#ringkasan"
              className="hover:text-white transition-colors"
            >
              Live Data
            </a>
            <Link
              href="/"
              className="text-white/70 hover:text-white transition-colors"
            >
              Portal Percepat
            </Link>
          </nav>

          {/* Right Area: User Chip & CTA Button (Plain Blue, No Icon) */}
          <div className="hidden sm:flex items-center gap-3">
            <div className="flex items-center rounded-xl bg-white/10 border border-white/25 px-3 py-1.5 text-xs text-white">
              <span className="max-w-[130px] lg:max-w-[180px] truncate font-medium text-white">
                {userDisplayName}
              </span>
            </div>

            <motion.div
              whileHover={shouldReduceMotion ? {} : { scale: 1.02 }}
              whileTap={shouldReduceMotion ? {} : { scale: 0.98 }}
            >
              <Link
                href="/simanris/dashboard"
                className="lg-btn-primary px-4 py-2 text-xs font-['Montserrat',sans-serif]"
              >
                <span>Masuk Dashboard</span>
              </Link>
            </motion.div>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden items-center gap-2">
            <Link
              href="/simanris/dashboard"
              className="lg-btn-primary px-3 py-1.5 text-xs font-['Montserrat',sans-serif]"
            >
              Dashboard
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg-btn-ghost px-2.5 py-1.5 text-xs font-semibold"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? "Tutup" : "Menu"}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="lg-glass pointer-events-auto relative mx-auto mt-2 max-w-7xl overflow-hidden rounded-2xl px-4 py-3 md:hidden space-y-2 text-xs"
            >
              <a
                href="#beranda"
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 font-medium text-white hover:bg-white/10"
              >
                Beranda
              </a>
              <a
                href="#alur"
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 font-medium text-white hover:bg-white/10"
              >
                Cara Kerja
              </a>
              <a
                href="#ringkasan"
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 font-medium text-white hover:bg-white/10"
              >
                Live Data
              </a>
              <div className="pt-2 border-t border-white/15 flex items-center justify-between">
                <span className="text-white/80 truncate">{userDisplayName}</span>
                <Link
                  href="/simanris/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="font-bold text-sky-200 font-['Montserrat',sans-serif]"
                >
                  Buka Dashboard
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="relative z-10">
        {/* =========================================================================
            SECTION 1 — BERANDA / HERO
        ========================================================================= */}
        <section
          id="beranda"
          ref={heroRef}
          className="relative min-h-[90vh] flex items-center justify-center overflow-hidden pt-12 pb-20 sm:pt-16 sm:pb-28 lg:pt-20 lg:pb-32"
        >
          {/* Subtle Ambient Radial Glow */}
          <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(125,196,255,0.22)_0%,rgba(0,66,129,0)_70%)] blur-3xl" />

          {/* Parallax Background Typography Watermark */}
          <motion.div
            aria-hidden="true"
            style={{ y: heroWatermarkY }}
            className="pointer-events-none select-none absolute left-1/2 top-[10%] -translate-x-1/2 w-full text-center overflow-hidden z-0"
          >
            <span className="block text-[16vw] font-black tracking-[-0.05em] leading-none text-white/[0.06] uppercase font-['Montserrat',sans-serif]">
              SIMANRIS
            </span>
          </motion.div>

          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 w-full">
            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14 items-center">
              {/* Left Column: Punchy Headline & Value Prop */}
              <motion.div
                style={{ opacity: heroContentOpacity }}
                initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 25 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: EASE_SNAPPY }}
                className="lg:col-span-7 space-y-6"
              >
                {/* Modern Pill Badge */}
                <div className="lg-glass relative inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-bold tracking-wide text-white font-['Montserrat',sans-serif]">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-300 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-300" />
                  </span>
                  <span>BBPOM DI MATARAM // RISK PLATFORM</span>
                </div>

                {/* Primary Headline: Plain Solid Blue Accent */}
                <div className="space-y-1">
                  <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-5xl leading-[1.12] font-['Montserrat',sans-serif]">
                    Kelola & Kendalikan <br />
                    <span className="text-[#9fd0ff]">
                      Risiko Organisasi
                    </span>{" "}
                    Lebih Cepat.
                  </h1>
                </div>

                {/* Clear, Human Description */}
                <p className="max-w-xl text-base text-white/85 sm:text-lg leading-relaxed font-normal">
                  Satu sistem untuk mengidentifikasi masalah, kalkulasi matriks 5×5 secara otomatis,
                  uji mitigasi dengan data dukung nyata, dan pantau penurunan risiko tanpa proses berbelit-belit.
                </p>

                {/* Action Buttons: Solid Plain Blue, No Icons */}
                <div className="pt-2 flex flex-wrap items-center gap-3.5 sm:gap-4">
                  <motion.div
                    whileHover={shouldReduceMotion ? {} : { scale: 1.02 }}
                    whileTap={shouldReduceMotion ? {} : { scale: 0.98 }}
                  >
                    <Link
                      href="/simanris/dashboard"
                      className="lg-btn-primary px-6 py-3.5 text-sm font-['Montserrat',sans-serif]"
                    >
                      <span>Masuk ke Dashboard</span>
                    </Link>
                  </motion.div>

                  <motion.div
                    whileHover={shouldReduceMotion ? {} : { scale: 1.02 }}
                    whileTap={shouldReduceMotion ? {} : { scale: 0.98 }}
                  >
                    <a
                      href="#alur"
                      className="lg-btn-ghost px-5 py-3.5 text-sm font-semibold font-['Montserrat',sans-serif]"
                    >
                      <span>Lihat Cara Kerja</span>
                    </a>
                  </motion.div>
                </div>

                {/* Micro Key Feature Badges: Clean Typographic Border, No Icons */}
                <div className="pt-6 border-t border-white/20 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="border-l-2 border-sky-300/80 pl-3">
                    <div className="font-bold text-white font-['Montserrat',sans-serif]">Standar SAPA APIP</div>
                    <div className="text-white/80 text-[11px]">Format Workbook Terverifikasi</div>
                  </div>
                  <div className="border-l-2 border-sky-300/80 pl-3">
                    <div className="font-bold text-white font-['Montserrat',sans-serif]">Matriks 5 × 5 Otomatis</div>
                    <div className="text-white/80 text-[11px]">Filter Risiko Tinggi (Skor ≥ 16)</div>
                  </div>
                  <div className="border-l-2 border-sky-300/80 pl-3">
                    <div className="font-bold text-white font-['Montserrat',sans-serif]">Bukti & Jejak Rekam</div>
                    <div className="text-white/80 text-[11px]">Tautan & Unggah Berkas Nyata</div>
                  </div>
                </div>
              </motion.div>

              {/* Right Column: Si Inges Mascot with Real Data Badges, No Icons */}
              <motion.div
                style={{ y: heroVisualY }}
                initial={{ opacity: 0, scale: shouldReduceMotion ? 1 : 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.75, delay: 0.15, ease: EASE_SNAPPY }}
                className="lg:col-span-5 relative flex items-center justify-center min-h-[460px] sm:min-h-[520px]"
              >
                {/* Ambient Lighting Halo */}
                <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[340px] sm:w-[440px] sm:h-[440px] rounded-full bg-[radial-gradient(circle,rgba(125,196,255,0.28)_0%,transparent_70%)] blur-2xl z-0" />

                {/* Lensa kaca di belakang maskot */}
                <div
                  aria-hidden="true"
                  className="lg-glass lg-refract pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[300px] w-[300px] sm:h-[380px] sm:w-[380px] rounded-full z-0"
                />

                {/* Concentric Orbit Rings */}
                <svg
                  className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] h-[380px] sm:w-[460px] sm:h-[460px] text-white/25 z-0"
                  viewBox="0 0 400 400"
                  fill="none"
                >
                  <circle cx="200" cy="200" r="185" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
                  <circle cx="200" cy="200" r="135" stroke="currentColor" strokeWidth="1" strokeDasharray="2 4" opacity="0.6" />
                  <circle cx="200" cy="200" r="85" stroke="currentColor" strokeWidth="1" opacity="0.35" />
                  <line x1="20" y1="200" x2="380" y2="200" stroke="currentColor" strokeWidth="0.8" opacity="0.25" strokeDasharray="3 3" />
                  <line x1="200" y1="20" x2="200" y2="380" stroke="currentColor" strokeWidth="0.8" opacity="0.25" strokeDasharray="3 3" />
                </svg>

                {/* Floating Telemetry Badge 1: Real Inherent High Data (No Icons, No Fake 41 Fallback) */}
                <motion.div
                  animate={shouldReduceMotion ? {} : { y: [0, -6, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                  className="lg-glass lg-refract absolute -left-2 sm:left-2 top-10 z-20 flex items-center rounded-2xl px-3.5 py-2"
                >
                  <div className="text-left font-['Montserrat',sans-serif]">
                    <div className="text-[10px] font-bold text-white/80 uppercase tracking-wider">
                      Prioritas Tinggi
                    </div>
                    <div className="text-xs font-black text-rose-200">
                      {overview ? (
                        <><AnimatedNumber value={overview.inherent_high} /> Risiko (≥ 16)</>
                      ) : loading ? (
                        "Memuat..."
                      ) : (
                        "- Risiko (≥ 16)"
                      )}
                    </div>
                  </div>
                </motion.div>

                {/* Floating Telemetry Badge 2: Dataset Aktif (No Icons, No Fake Period Fallback) */}
                <motion.div
                  animate={shouldReduceMotion ? {} : { y: [0, 6, 0] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
                  className="lg-glass lg-refract absolute -right-2 sm:right-2 bottom-16 z-20 flex items-center rounded-2xl px-3.5 py-2"
                >
                  <div className="text-left font-['Montserrat',sans-serif]">
                    <div className="text-[10px] font-bold text-white/80 uppercase tracking-wider">
                      {overview?.period?.year ? `SAPA APIP ${overview.period.year}` : "SAPA APIP"}
                    </div>
                    <div className="text-xs font-black text-sky-100">
                      {overview?.period?.period_name || (loading ? "Memuat..." : "Data Aktif")}
                    </div>
                  </div>
                </motion.div>

                {/* Floating Badge 3: Unit Kerja (Real count from API, No Fake 100% claim) */}
                <motion.div
                  animate={shouldReduceMotion ? {} : { y: [0, -5, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1.2 }}
                  className="lg-glass absolute left-2 sm:left-6 bottom-4 z-20 hidden sm:flex items-center gap-2 rounded-xl px-3 py-1.5 text-[11px] font-['Montserrat',sans-serif]"
                >
                  <span className="text-white font-bold">
                    {overview?.functions_count ?? masterOptions?.functions?.length ?? "-"} Unit Kerja
                  </span>
                  <span className="text-white/80">Terintegrasi</span>
                </motion.div>

                {/* Si Inges Character Render */}
                <motion.div
                  animate={shouldReduceMotion ? {} : { y: [-6, 6, -6] }}
                  transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
                  className="relative z-10 flex flex-col items-center"
                >
                  <Image
                    src="/assets/images/inges-simanris.png"
                    alt="Mascot Si Inges BBPOM di Mataram"
                    width={764}
                    height={1024}
                    priority
                    className="w-auto h-[380px] sm:h-[450px] lg:h-[500px] object-contain drop-shadow-[0_24px_48px_rgba(0,20,60,0.55)] select-none pointer-events-none"
                  />
                  {/* Pedestal Shadow under sandals */}
                  <div className="w-48 sm:w-56 h-4 rounded-full bg-gradient-to-r from-transparent via-black/25 to-transparent blur-md -mt-2 z-0" />
                </motion.div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 2 — CARA KERJA (pernyataan singkat)
        ========================================================================= */}
        <section id="alur" className="relative py-20 sm:py-28">
          <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
            <motion.span
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: EASE_SNAPPY }}
              className="lg-glass relative inline-block rounded-full px-4 py-1.5 mb-6 text-[11px] font-bold uppercase tracking-[0.22em] text-white font-['Montserrat',sans-serif]"
            >
              Cara Kerja SIMANRIS
            </motion.span>

            <WordScrub
              text="Petakan risiko sejak dini, hitung skor matriks 5×5 secara otomatis, uji pengendalian dengan bukti nyata, lalu pantau penurunan risiko residual setiap semester. SIMANRIS menyatukan semuanya dalam satu sistem."
              highlightWords={["risiko", "5×5", "otomatis", "bukti", "residual", "simanris", "satu"]}
            />
          </div>
        </section>

        {/* =========================================================================
            SECTION 3 — DATA SUMMARY / LIVE RISK ENGINE (Real Data Only, No Fake Fallbacks)
        ========================================================================= */}
        <section
          id="ringkasan"
          className="relative py-24 sm:py-32"
        >
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            {/* Header Data Summary */}
            <motion.div
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: EASE_SNAPPY }}
              className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-14"
            >
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center text-xs font-bold uppercase tracking-widest text-sky-200 font-['Montserrat',sans-serif]">
                  <span>[ 03 // LIVE DATA ENGINE ]</span>
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl font-['Montserrat',sans-serif]">
                  Data Riil Manajemen Risiko
                </h2>
                <p className="text-sm sm:text-base text-white/85">
                  Angka aktual yang tersinkronisasi otomatis dengan data terpublikasi
                  di database internal SIMANRIS BBPOM di Mataram.
                </p>
              </div>

              {/* Action Buttons: Solid Plain Blue, No Icons */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={fetchData}
                  disabled={loading}
                  className="lg-btn-ghost px-3.5 py-2 text-xs font-semibold font-['Montserrat',sans-serif]"
                >
                  <span>{loading ? "Menyegarkan..." : "Segarkan Data"}</span>
                </button>

                <Link
                  href="/simanris/dashboard"
                  className="lg-btn-primary px-4 py-2 text-xs font-['Montserrat',sans-serif]"
                >
                  <span>Buka Dashboard</span>
                </Link>
              </div>
            </motion.div>

            {/* Error Banner if API fails */}
            {error && (
              <div className="mb-8 rounded-xl border border-rose-300/50 bg-rose-500/25 backdrop-blur-md p-4 text-xs text-rose-50 flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="font-bold text-white font-['Montserrat',sans-serif]">Koneksi API SIMANRIS Terkendala</div>
                  <div>{error} Silakan klik tombol &apos;Coba Lagi&apos; untuk mencoba ulang.</div>
                </div>
                <button
                  type="button"
                  onClick={fetchData}
                  className="font-bold underline text-white ml-2 shrink-0"
                >
                  Coba Lagi
                </button>
              </div>
            )}

            {/* Real Metrics Composition */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Primary Metric: Total Peristiwa Risiko (No Fake Fallback, No Icons) */}
              <motion.div
                initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, ease: EASE_SNAPPY }}
                className="lg-glass lg-refract relative lg:col-span-7 rounded-2xl p-8 sm:p-10 flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs text-white/80 mb-4">
                    <span className="font-bold tracking-wider uppercase text-sky-200 font-['Montserrat',sans-serif]">
                      TOTAL PERISTIWA RISIKO TERDAFTAR
                    </span>
                  </div>

                  {loading ? (
                    <div className="h-20 w-48 animate-pulse rounded bg-white/15 my-2" />
                  ) : (
                    <div className="text-6xl sm:text-7xl lg:text-8xl font-black tracking-tight text-white font-['Montserrat',sans-serif] leading-none my-2">
                      <AnimatedNumber value={overview?.total_records ?? 0} />
                    </div>
                  )}

                  <p className="mt-4 text-sm sm:text-base text-white/85 leading-relaxed max-w-lg">
                    Peristiwa risiko aktif dari kompilasi seluruh unit kerja yang tercatat pada
                    workbook manajemen risiko BBPOM di Mataram.
                  </p>
                </div>

                <div className="mt-8 pt-5 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs text-white/80">
                  <span className="truncate max-w-[280px]">
                    File: {overview?.batch?.file_name || (loading ? "Memuat file..." : "Belum ada file terpublikasi")}
                  </span>
                  <span className="text-sky-200 font-bold font-['Montserrat',sans-serif]">
                    {overview?.total_records ? "Terdata di Database" : (loading ? "Memuat..." : "-")}
                  </span>
                </div>
              </motion.div>

              {/* Supporting Metrics Column */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                {/* Metric Card 2: Risiko Inheren Tinggi (Real Data, No Fake Fallbacks, No Icons) */}
                <motion.div
                  initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 25 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: 0.1, ease: EASE_SNAPPY }}
                  className="lg-glass lg-hover relative rounded-2xl p-6 flex-1 flex flex-col justify-between"
                >
                  <div>
                    <div className="text-xs mb-2">
                      <span className="font-bold text-rose-200 uppercase tracking-wider font-['Montserrat',sans-serif]">
                        Risiko Inheren Tinggi (≥ 16)
                      </span>
                    </div>

                    {loading ? (
                      <div className="h-10 w-24 animate-pulse rounded bg-white/15 my-1" />
                    ) : (
                      <div className="text-4xl sm:text-5xl font-black text-rose-200 font-['Montserrat',sans-serif] tracking-tight">
                        <AnimatedNumber value={overview?.inherent_high ?? 0} />
                      </div>
                    )}

                    <p className="mt-2 text-xs text-white/85 leading-relaxed">
                      Risiko prioritas utama yang wajib menjalani pengujian efektivitas pengendalian
                      serta dilengkapi dokumen pendukung.
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs">
                    <span className="text-white/80">Wajib Uji Petik</span>
                    <Link
                      href="/simanris/entry-pengujian"
                      className="font-bold text-sky-200 hover:text-white font-['Montserrat',sans-serif]"
                    >
                      Uji Pengendalian
                    </Link>
                  </div>
                </motion.div>

                {/* Metric Card 3: Fungsi & Periode (Real Data, No Fake Fallbacks, No Icons) */}
                <motion.div
                  initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 25 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: 0.2, ease: EASE_SNAPPY }}
                  className="lg-glass lg-hover relative rounded-2xl p-6 flex-1 flex flex-col justify-between"
                >
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-white/80 uppercase font-bold tracking-wider mb-1 font-['Montserrat',sans-serif]">
                        Unit Kerja
                      </div>
                      {loading ? (
                        <div className="h-9 w-16 animate-pulse rounded bg-white/15 my-1" />
                      ) : (
                        <div className="text-3xl sm:text-4xl font-black text-white font-['Montserrat',sans-serif]">
                          <AnimatedNumber
                            value={overview?.functions_count || masterOptions?.functions?.length || 0}
                          />
                        </div>
                      )}
                      <div className="text-[11px] text-white/80 mt-1">
                        Fungsi Operasional
                      </div>
                    </div>

                    <div>
                      <div className="text-xs text-white/80 uppercase font-bold tracking-wider mb-1 font-['Montserrat',sans-serif]">
                        Periode Aktif
                      </div>
                      <div className="text-xl sm:text-2xl font-black text-sky-100 tracking-tight truncate font-['Montserrat',sans-serif]">
                        {overview?.period?.period_name || (loading ? "Memuat..." : "-")}
                      </div>
                      <div className="text-[11px] text-white/80 mt-1">
                        {overview?.period?.year ? `Tahun Anggaran ${overview.period.year}` : (loading ? "Memuat..." : "Tahun Anggaran Berjalan")}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/80">
                    <span>Kompilasi Seluruh Fungsi</span>
                    <span className="text-sky-200 font-bold font-['Montserrat',sans-serif]">
                      {overview?.total_records ? "Aktif di Sistem" : (loading ? "Memuat..." : "-")}
                    </span>
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Seamless Transition Action Bar: Solid Plain Blue Button, No Icons */}
            <motion.div
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: EASE_SNAPPY }}
              className="lg-glass lg-refract relative mt-8 rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="text-sm font-bold text-white font-['Montserrat',sans-serif]">
                  Siap mengeksplorasi matriks risiko dan visualisasi sebaran?
                </div>
                <p className="text-xs text-white/85">
                  Akses matriks heatmap 5×5, grafik tren risiko residual, perbandingan kategori, dan daftar register lengkap.
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <Link
                  href="/simanris/data-risiko"
                  className="lg-btn-ghost px-4 py-2.5 text-xs font-['Montserrat',sans-serif]"
                >
                  Daftar Risiko Lengkap
                </Link>
                <Link
                  href="/simanris/dashboard"
                  className="lg-btn-primary px-5 py-2.5 text-xs font-['Montserrat',sans-serif]"
                >
                  <span>Buka Dashboard Operasional</span>
                </Link>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* =========================================================================
          FOOTER (Clean, No Icons)
      ========================================================================= */}
      <footer className="relative z-10 border-t border-white/10 bg-[#001a38]/70 backdrop-blur-xl text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
            {/* Identity Column */}
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 border border-white/10 shadow-sm">
                  <Image
                    src="/assets/images/bpom_without_label.webp"
                    alt="Logo BBPOM di Mataram"
                    width={36}
                    height={36}
                    className="h-full w-auto object-contain"
                  />
                </div>
                <div>
                  <div className="text-base font-extrabold tracking-tight text-white leading-tight font-['Montserrat',sans-serif]">
                    SIMANRIS
                  </div>
                  <div className="text-[11px] text-blue-300 font-['Montserrat',sans-serif]">
                    Sistem Informasi Manajemen Risiko
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed max-w-md">
                Sistem informasi internal Balai Besar Pengawas Obat dan Makanan di Mataram untuk
                penyelenggaraan manajemen risiko terintegrasi, transparan, dan akuntabel guna mendukung
                pengawasan obat dan makanan yang optimal di Provinsi Nusa Tenggara Barat.
              </p>

              <div className="pt-2 text-[11px] text-slate-400">
                Bagian dari Ekosistem Layanan Terpadu <span className="font-bold text-white font-['Montserrat',sans-serif]">PERCEPAT</span>
              </div>
            </div>

            {/* Address & Contact Column: Clean Text Without Icons */}
            <div className="md:col-span-4 space-y-3 text-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-300 font-['Montserrat',sans-serif]">
                Kantor & Kontak Resmi
              </div>
              <div className="space-y-2.5 text-slate-300">
                <div>
                  <span className="font-semibold text-slate-200">Alamat: </span>
                  <span className="leading-relaxed">
                    Jl. Cendrawasih No. 8, Karang Taliwang, Kec. Cakranegara, Kota Mataram, Nusa Tenggara Barat 83239
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-200">Telepon: </span>
                  <span>(0370) 621926</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-200">Email: </span>
                  <span>bpom_mataram@pom.go.id</span>
                </div>
              </div>
            </div>

            {/* Navigation Fast Links: Clean Text Without Icons */}
            <div className="md:col-span-3 space-y-3 text-xs">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-300 font-['Montserrat',sans-serif]">
                Navigasi SIMANRIS
              </div>
              <ul className="space-y-2 text-slate-300">
                <li>
                  <Link
                    href="/simanris/dashboard"
                    className="hover:text-white transition-colors"
                  >
                    Dashboard Operasional
                  </Link>
                </li>
                <li>
                  <Link
                    href="/simanris/data-excel"
                    className="hover:text-white transition-colors"
                  >
                    Data Excel & Riwayat
                  </Link>
                </li>
                <li>
                  <Link
                    href="/simanris/data-risiko"
                    className="hover:text-white transition-colors"
                  >
                    Daftar Seluruh Risiko
                  </Link>
                </li>
                <li>
                  <Link
                    href="/simanris/entry-pengujian"
                    className="hover:text-white transition-colors"
                  >
                    Entry Data Pengujian
                  </Link>
                </li>
                <li>
                  <Link
                    href="/"
                    className="hover:text-white transition-colors"
                  >
                    Kembali ke Portal Percepat
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Copyright */}
          <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-400">
            <div>
              © 2026 Balai Besar Pengawas Obat dan Makanan di Mataram. Hak Cipta Dilindungi.
            </div>
            <div className="flex items-center gap-4 text-slate-400 font-['Montserrat',sans-serif]">
              <span>SIMANRIS v2.4</span>
              <span>•</span>
              <span>SAPA APIP Compliant</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
