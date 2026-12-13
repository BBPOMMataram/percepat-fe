"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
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
import type { OverviewData, SimanrisPublicSummary } from "../types";
import { Glass, LiquidBackground, LiquidGlassStyles, RefractProvider, useGlass, useRefractSupport } from "./liquid-glass";

// ============================================================================
// MOTION CURVES & ANIMATION HELPERS
// ============================================================================
const EASE_SNAPPY = [0.16, 1, 0.3, 1] as const;
/** Tahun hak cipta (WITA), dihitung sekali di tingkat modul — bukan saat render. */
const COPYRIGHT_YEAR = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Makassar", year: "numeric" }).format(new Date());

function AnimatedNumber({ value }: { value: number }) {
  const shouldReduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    if (shouldReduceMotion || value === 0) return;
    let start = 0;
    const end = value;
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

  return <span>{shouldReduceMotion || value === 0 ? value : displayValue}</span>;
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
  const opacity = useTransform(progress, range, [0.18, 1]);
  const y = useTransform(progress, range, [6, 0]);
  return (
    <motion.span
      style={{ opacity, y }}
      className={`inline-block mr-[0.26em] ${highlight ? "text-[#005baa]" : "text-[#0b1a33]"}`}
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
      className="lg-display text-[28px] font-extrabold leading-[1.18] tracking-[-0.04em] sm:text-4xl md:text-[46px] lg:text-[54px]"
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

/** Lensa / benda kaca yang bisa diseret di hero (membiaskan teks di belakangnya). */
function DraggableGlass({
  constraintsRef,
  className,
  size,
  radius,
  bezel,
  strength,
  tint,
  magnify = false,
  floatDelay = 0,
  label,
  children,
}: {
  constraintsRef: RefObject<HTMLElement | null>;
  className: string;
  size: number;
  radius: number;
  bezel: number;
  strength: number;
  tint?: string;
  magnify?: boolean;
  floatDelay?: number;
  label: string;
  children?: ReactNode;
}) {
  const reduce = useReducedMotion();
  const glass = useGlass<HTMLDivElement>({ radius, bezel, strength, blur: 0.6, magnify });
  // Pembungkus melayang naik-turun; isinya yang diseret (agar dua animasi tidak berebut posisi y).
  return (
    <motion.div
      animate={reduce ? undefined : { y: [0, -10, 0] }}
      transition={reduce ? undefined : { duration: 6, repeat: Infinity, ease: "easeInOut", delay: floatDelay }}
      className={`absolute z-30 ${className}`}
    >
      <motion.div
        ref={glass.attach}
        drag
        dragConstraints={constraintsRef}
        dragElastic={0.18}
        whileDrag={{ scale: 1.06 }}
        role="img"
        aria-label={label}
        className="lg-glass lg-glass-clear lg-grab relative"
        style={{ width: size, height: size, borderRadius: radius >= 999 ? 9999 : radius, background: tint, ...glass.style }}
      >
        {glass.defs}
        {children}
      </motion.div>
    </motion.div>
  );
}

/** Label kecil huruf mono, gaya eyebrow. */
function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="lg-mono text-[11px] font-medium uppercase tracking-[0.24em] text-[#4a5a75]">{children}</div>
  );
}

export function SimanrisLandingView() {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);
  const shouldReduceMotion = useReducedMotion();
  const refract = useRefractSupport();

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll();
  const { scrollYProgress: heroScroll } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroContentOpacity = useTransform(heroScroll, [0, 0.9], [1, 0.35]);
  const windowY = useTransform(heroScroll, [0, 1], shouldReduceMotion ? ["0%", "0%"] : ["0%", "-6%"]);

  const nav = useGlass<HTMLDivElement>({ radius: 999, bezel: 12, strength: 26 });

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

  // Landing bersifat publik: KPI diambil dari ringkasan agregat tanpa login (GET /public/summary).
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await simanrisApi.getPublicSummary();
      setOverview(publicSummaryToOverview(summary));
    } catch (err) {
      console.error("Gagal memuat data ringkasan SIMANRIS:", err);
      setError("Data ringkasan belum bisa dimuat dari server SIMANRIS.");
    } finally {
      setLoading(false);
    }
  };

  // Muat awal: setState hanya di dalam callback Promise (bukan langsung di effect).
  useEffect(() => {
    let alive = true;
    simanrisApi
      .getPublicSummary()
      .then((summary) => {
        if (alive) setOverview(publicSummaryToOverview(summary));
      })
      .catch((err) => {
        console.error("Gagal memuat data ringkasan SIMANRIS:", err);
        if (alive) setError("Data ringkasan belum bisa dimuat dari server SIMANRIS.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const userDisplayName = user?.name || user?.email || null;
  const reveal = (delay = 0) => ({
    initial: { opacity: 0, y: shouldReduceMotion ? 0 : 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-60px" },
    transition: { duration: 0.7, delay, ease: EASE_SNAPPY },
  }) as const;

  return (
    <RefractProvider enabled={refract}>
      <div className="lg-root lg-display relative min-h-screen overflow-x-hidden text-[#0b1a33] selection:bg-[#0b1a33] selection:text-white">
        <LiquidGlassStyles />
        <LiquidBackground />

        {/* Indikator scroll */}
        <motion.div
          className="fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#1d4ed8] via-[#0ea5e9] to-[#14b8a6]"
          style={{ scaleX: scrollYProgress }}
        />

        {/* =========================================================================
            NAVBAR — pil kaca
        ========================================================================= */}
        <header className="pointer-events-none sticky top-0 z-40 w-full px-3 pt-4 sm:px-6">
          <div
            ref={nav.attach}
            style={{ borderRadius: 9999, ...nav.style }}
            className="lg-glass pointer-events-auto mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 pl-2.5 pr-2"
          >
            {nav.defs}
            <Link href="/simanris" className="flex items-center gap-2.5 rounded-full pr-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white p-1.5 shadow-[inset_0_0_0_1px_rgba(11,26,51,0.06)]">
                <Image
                  src="/assets/images/bpom_without_label.webp"
                  alt="Logo BBPOM di Mataram"
                  width={28}
                  height={28}
                  className="h-full w-auto object-contain"
                  priority
                />
              </span>
              <span className="text-[15px] font-bold tracking-[-0.02em]">SIMANRIS</span>
            </Link>

            <nav className="hidden items-center gap-7 text-[14px] font-medium text-[#33415c] md:flex">
              <a href="#beranda" className="transition-colors hover:text-[#0b1a33]">
                Beranda
              </a>
              <a href="#alur" className="transition-colors hover:text-[#0b1a33]">
                Cara Kerja
              </a>
              <a href="#ringkasan" className="transition-colors hover:text-[#0b1a33]">
                Data
              </a>
              <Link href="/" className="transition-colors hover:text-[#0b1a33]">
                Portal Percepat
              </Link>
            </nav>

            <div className="flex items-center gap-2">
              {userDisplayName && (
                <span className="hidden max-w-[160px] truncate rounded-full px-3 text-[13px] font-medium text-[#4a5a75] lg:inline">
                  {userDisplayName}
                </span>
              )}
              <Link href="/simanris/dashboard" className="lg-btn-dark px-4 py-2 text-[13px]">
                Masuk Dashboard
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg-btn-light px-3 py-2 text-[13px] md:hidden"
                aria-expanded={mobileMenuOpen}
                aria-label="Buka menu"
              >
                {mobileMenuOpen ? "Tutup" : "Menu"}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-auto mx-auto mt-2 max-w-5xl md:hidden"
              >
                <Glass radius={24} className="space-y-1 p-2 text-sm font-medium">
                  {[
                    ["#beranda", "Beranda"],
                    ["#alur", "Cara Kerja"],
                    ["#ringkasan", "Data"],
                  ].map(([href, label]) => (
                    <a
                      key={href}
                      href={href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="relative z-10 block rounded-2xl px-4 py-2.5 hover:bg-white/50"
                    >
                      {label}
                    </a>
                  ))}
                  <Link href="/" className="relative z-10 block rounded-2xl px-4 py-2.5 text-[#4a5a75] hover:bg-white/50">
                    Portal Percepat
                  </Link>
                </Glass>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main className="relative z-10">
          {/* =========================================================================
              HERO
          ========================================================================= */}
          <section
            id="beranda"
            ref={heroRef}
            className="relative flex min-h-[88vh] flex-col items-center justify-center px-4 pb-16 pt-14 text-center sm:px-6 sm:pt-20"
          >
            {/* Benda kaca yang bisa diseret — membiaskan judul di belakangnya */}
            <DraggableGlass
              constraintsRef={heroRef}
              label="Lensa kaca yang bisa diseret"
              className="right-[6%] top-[14%] hidden sm:block lg:right-[14%] lg:top-[16%]"
              size={170}
              radius={999}
              bezel={85}
              strength={46}
              magnify
              tint="linear-gradient(140deg, rgba(255,255,255,0.28), rgba(186,214,255,0.12))"
            >
              <span className="lg-mono pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] tracking-[0.18em] text-[#4a5a75]">
                ← seret →
              </span>
            </DraggableGlass>
            <DraggableGlass
              constraintsRef={heroRef}
              label="Cincin kaca"
              className="bottom-[16%] left-[4%] hidden md:block lg:left-[9%]"
              size={150}
              radius={999}
              bezel={22}
              strength={44}
              floatDelay={1.2}
              tint="transparent"
            >
              <span className="pointer-events-none absolute inset-[22px] rounded-full bg-[#eef3fb]/0 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.7)]" />
            </DraggableGlass>
            <DraggableGlass
              constraintsRef={heroRef}
              label="Kotak kaca"
              className="right-[4%] top-[58%] hidden lg:block"
              size={104}
              radius={30}
              bezel={26}
              strength={40}
              floatDelay={2.1}
              tint="linear-gradient(140deg, rgba(255,196,120,0.55), rgba(255,160,90,0.35))"
            />

            <motion.div
              style={{ opacity: heroContentOpacity }}
              initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE_SNAPPY }}
              className="relative z-20 mx-auto flex max-w-5xl flex-col items-center"
            >
              <Glass radius={999} bezel={10} strength={20} className="inline-flex items-center gap-2 px-3.5 py-1.5 text-[13px] font-medium text-[#33415c]">
                <span className="relative z-10 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0ea5e9] opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0ea5e9]" />
                </span>
                <span className="relative z-10">BBPOM di Mataram · Sistem Manajemen Risiko</span>
              </Glass>

              <h1 className="mt-7 text-[44px] font-extrabold leading-[0.98] tracking-[-0.055em] sm:text-[60px] lg:text-[88px]">
                Kelola &amp; Kendalikan
                <br />
                <span className="lg-gradient-text">Risiko Organisasi</span> Lebih Cepat.
              </h1>

              <p className="mt-7 max-w-2xl text-[17px] leading-relaxed text-[#4a5a75] sm:text-lg">
                Satu sistem untuk mengidentifikasi masalah, kalkulasi matriks 5×5 secara otomatis, uji mitigasi dengan data
                dukung nyata, dan pantau penurunan risiko tanpa proses berbelit-belit.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Link href="/simanris/dashboard" className="lg-btn-dark px-6 py-3.5 text-[15px]">
                  Masuk ke Dashboard
                </Link>
                <a href="#alur" className="lg-btn-light px-6 py-3.5 text-[15px]">
                  Lihat Cara Kerja
                </a>
              </div>

              <div className="lg-mono mt-10 text-[11px] uppercase tracking-[0.22em] text-[#4a5a75]">
                Standar SAPA APIP · Matriks 5×5 Otomatis · Bukti &amp; Jejak Rekam
              </div>
            </motion.div>
          </section>

          {/* =========================================================================
              JENDELA KACA — Si Inges + data langsung
          ========================================================================= */}
          <section className="relative px-4 pb-24 sm:px-6">
            <motion.div style={{ y: windowY }} {...reveal(0)} className="mx-auto max-w-6xl">
              <Glass radius={32} bezel={22} strength={30} className="overflow-hidden">
                {/* bilah jendela */}
                <div className="relative z-10 flex items-center gap-2 border-b border-white/60 px-5 py-3.5">
                  <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
                  <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
                  <span className="h-3 w-3 rounded-full bg-[#28c840]" />
                  <span className="lg-mono ml-3 text-[11px] uppercase tracking-[0.2em] text-[#4a5a75]">simanris / ringkasan</span>
                </div>

                <div className="relative z-10 grid grid-cols-1 items-center gap-8 p-6 sm:p-10 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-7">
                    <Eyebrow>Data langsung</Eyebrow>
                    <h2 className="text-3xl font-extrabold leading-[1.05] tracking-[-0.045em] sm:text-[42px]">
                      Ringkasan risiko yang selalu terbaru.
                    </h2>

                    <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
                      <div className="lg-tile lg-hover rounded-[20px] p-4 text-left">
                        <div className="relative z-10">
                          <div className="lg-mono text-[10px] uppercase tracking-[0.18em] text-[#4a5a75]">Prioritas tinggi</div>
                          <div className="mt-1.5 text-2xl font-extrabold tracking-[-0.04em] text-[#be123c]">
                            {overview ? <AnimatedNumber value={overview.inherent_high} /> : loading ? "…" : "-"}
                          </div>
                          <div className="text-[12px] text-[#4a5a75]">risiko skor ≥ 16</div>
                        </div>
                      </div>
                      <div className="lg-tile lg-hover rounded-[20px] p-4 text-left">
                        <div className="relative z-10">
                          <div className="lg-mono text-[10px] uppercase tracking-[0.18em] text-[#4a5a75]">
                            {overview?.period?.year ? `SAPA APIP ${overview.period.year}` : "Dataset aktif"}
                          </div>
                          <div className="mt-1.5 truncate text-lg font-extrabold tracking-[-0.03em] text-[#004281]">
                            {overview?.period?.period_name || (loading ? "…" : "-")}
                          </div>
                          <div className="text-[12px] text-[#4a5a75]">periode berjalan</div>
                        </div>
                      </div>
                      <div className="lg-tile lg-hover rounded-[20px] p-4 text-left">
                        <div className="relative z-10">
                          <div className="lg-mono text-[10px] uppercase tracking-[0.18em] text-[#4a5a75]">Unit kerja</div>
                          <div className="mt-1.5 text-2xl font-extrabold tracking-[-0.04em]">
                            {overview ? <AnimatedNumber value={overview.functions_count} /> : loading ? "…" : "-"}
                          </div>
                          <div className="text-[12px] text-[#4a5a75]">terintegrasi</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="relative flex min-h-[360px] items-end justify-center lg:col-span-5">
                    <div className="pointer-events-none absolute bottom-6 left-1/2 h-[300px] w-[300px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(14,165,233,0.25),transparent_70%)] blur-2xl" />
                    <motion.div
                      animate={shouldReduceMotion ? {} : { y: [-6, 6, -6] }}
                      transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                      className="relative z-10 flex flex-col items-center"
                    >
                      <Image
                        src="/assets/images/inges-simanris.png"
                        alt="Maskot Si Inges BBPOM di Mataram"
                        width={764}
                        height={1024}
                        priority
                        className="pointer-events-none h-[340px] w-auto select-none object-contain drop-shadow-[0_24px_40px_rgba(22,52,110,0.28)] sm:h-[400px]"
                      />
                      <div className="-mt-2 h-4 w-48 rounded-full bg-gradient-to-r from-transparent via-[#0b1a33]/20 to-transparent blur-md" />
                    </motion.div>
                  </div>
                </div>
              </Glass>
            </motion.div>
          </section>

          {/* =========================================================================
              CARA KERJA — pernyataan singkat
          ========================================================================= */}
          <section id="alur" className="relative px-4 py-24 sm:px-6 sm:py-32">
            <div className="mx-auto max-w-5xl text-center">
              <motion.div {...reveal(0)} className="mb-7 flex justify-center">
                <Eyebrow>Cara kerja SIMANRIS</Eyebrow>
              </motion.div>
              <WordScrub
                text="Petakan risiko sejak dini, hitung skor matriks 5×5 secara otomatis, uji pengendalian dengan bukti nyata, lalu pantau penurunan risiko residual setiap semester. SIMANRIS menyatukan semuanya dalam satu sistem."
                highlightWords={["risiko", "5×5", "otomatis", "bukti", "residual", "simanris", "satu"]}
              />
            </div>
          </section>

          {/* =========================================================================
              DATA RIIL
          ========================================================================= */}
          <section id="ringkasan" className="relative px-4 pb-28 sm:px-6">
            <div className="mx-auto max-w-6xl">
              <motion.div {...reveal(0)} className="mb-12 flex flex-col items-center text-center">
                <Eyebrow>Data riil</Eyebrow>
                <h2 className="mt-4 max-w-3xl text-4xl font-extrabold leading-[1.02] tracking-[-0.05em] sm:text-[56px]">
                  Angka nyata, langsung dari sistem.
                </h2>
                <p className="mt-4 max-w-xl text-[16px] text-[#4a5a75]">
                  Tersinkron otomatis dengan data terpublikasi SIMANRIS BBPOM di Mataram.
                </p>
                <div className="mt-6 flex gap-3">
                  <button type="button" onClick={() => void fetchData()} disabled={loading} className="lg-btn-light px-4 py-2 text-[13px]">
                    {loading ? "Menyegarkan…" : "Segarkan Data"}
                  </button>
                  <Link href="/simanris/dashboard" className="lg-btn-dark px-4 py-2 text-[13px]">
                    Buka Dashboard
                  </Link>
                </div>
              </motion.div>

              {error && (
                <Glass radius={20} className="mb-8 flex items-center justify-between gap-3 p-4 text-sm">
                  <span className="relative z-10 text-[#be123c]">{error}</span>
                  <button type="button" onClick={() => void fetchData()} className="lg-btn-dark relative z-10 shrink-0 px-4 py-1.5 text-[13px]">
                    Coba Lagi
                  </button>
                </Glass>
              )}

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <motion.div {...reveal(0)} className="lg:col-span-7">
                  <Glass radius={28} bezel={20} strength={30} className="lg-hover flex h-full flex-col justify-between p-8 sm:p-10">
                    <div className="relative z-10">
                      <Eyebrow>Total peristiwa risiko terdaftar</Eyebrow>
                      {loading ? (
                        <div className="my-4 h-20 w-48 animate-pulse rounded-2xl bg-white/60" />
                      ) : (
                        <div className="my-3 text-7xl font-extrabold leading-none tracking-[-0.06em] sm:text-8xl lg:text-[120px]">
                          {overview ? <AnimatedNumber value={overview.total_records} /> : "-"}
                        </div>
                      )}
                      <p className="max-w-md text-[15px] leading-relaxed text-[#4a5a75]">
                        Peristiwa risiko aktif dari kompilasi seluruh unit kerja pada workbook manajemen risiko BBPOM di Mataram.
                      </p>
                    </div>
                    <div className="relative z-10 mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/70 pt-4 text-[13px] text-[#4a5a75]">
                      <span className="max-w-[300px] truncate">
                        {overview?.batch?.file_name || (loading ? "Memuat…" : "Belum ada file terpublikasi")}
                      </span>
                      <span className="lg-mono text-[11px] uppercase tracking-[0.16em] text-[#004281]">
                        {overview?.total_records ? "Terdata" : loading ? "…" : "-"}
                      </span>
                    </div>
                  </Glass>
                </motion.div>

                <div className="flex flex-col gap-5 lg:col-span-5">
                  <motion.div {...reveal(0.08)} className="flex-1">
                    <Glass radius={28} bezel={20} strength={28} className="lg-hover h-full p-7">
                      <div className="relative z-10">
                        <Eyebrow>Risiko inheren tinggi (≥ 16)</Eyebrow>
                        {loading ? (
                          <div className="my-3 h-12 w-24 animate-pulse rounded-xl bg-white/60" />
                        ) : (
                          <div className="my-2 text-6xl font-extrabold tracking-[-0.06em] text-[#be123c]">
                            {overview ? <AnimatedNumber value={overview.inherent_high} /> : "-"}
                          </div>
                        )}
                        <p className="text-[14px] leading-relaxed text-[#4a5a75]">
                          Prioritas utama yang wajib menjalani uji efektivitas pengendalian beserta dokumen pendukung.
                        </p>
                      </div>
                    </Glass>
                  </motion.div>

                  <motion.div {...reveal(0.16)} className="flex-1">
                    <Glass radius={28} bezel={20} strength={28} className="lg-hover h-full p-7">
                      <div className="relative z-10 grid grid-cols-2 gap-5">
                        <div>
                          <Eyebrow>Unit kerja</Eyebrow>
                          {loading ? (
                            <div className="my-2 h-10 w-16 animate-pulse rounded-xl bg-white/60" />
                          ) : (
                            <div className="mt-2 text-5xl font-extrabold tracking-[-0.06em]">
                              {overview ? <AnimatedNumber value={overview.functions_count} /> : "-"}
                            </div>
                          )}
                          <div className="mt-1 text-[13px] text-[#4a5a75]">Fungsi</div>
                        </div>
                        <div className="min-w-0">
                          <Eyebrow>Periode aktif</Eyebrow>
                          <div className="mt-2 truncate text-2xl font-extrabold tracking-[-0.04em] text-[#004281]">
                            {overview?.period?.period_name || (loading ? "…" : "-")}
                          </div>
                          <div className="mt-1 text-[13px] text-[#4a5a75]">
                            {overview?.period?.year ? `Tahun ${overview.period.year}` : loading ? "…" : "-"}
                          </div>
                        </div>
                      </div>
                    </Glass>
                  </motion.div>
                </div>
              </div>

              <motion.div {...reveal(0)} className="mt-5">
                <Glass radius={28} bezel={18} strength={26} className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-7">
                  <div className="relative z-10">
                    <div className="text-lg font-bold tracking-[-0.02em]">Siap melihat matriks risiko dan sebarannya?</div>
                    <p className="text-[14px] text-[#4a5a75]">Heatmap 5×5, tren risiko residual, dan perbandingan kategori ada di dashboard.</p>
                  </div>
                  <Link href="/simanris/dashboard" className="lg-btn-dark relative z-10 shrink-0 px-5 py-2.5 text-[14px]">
                    Buka Dashboard
                  </Link>
                </Glass>
              </motion.div>
            </div>
          </section>
        </main>

        {/* =========================================================================
            FOOTER — kaca terang
        ========================================================================= */}
        <footer className="relative z-10 px-4 pb-8 sm:px-6">
          <Glass radius={32} bezel={18} strength={22} className="mx-auto max-w-6xl p-8 sm:p-10">
            <div className="relative z-10 grid grid-cols-1 gap-10 md:grid-cols-12">
              <div className="space-y-4 md:col-span-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white p-1.5">
                    <Image
                      src="/assets/images/bpom_without_label.webp"
                      alt="Logo BBPOM di Mataram"
                      width={34}
                      height={34}
                      className="h-full w-auto object-contain"
                    />
                  </span>
                  <div>
                    <div className="text-base font-extrabold tracking-[-0.02em]">SIMANRIS</div>
                    <div className="text-[12px] text-[#4a5a75]">Sistem Informasi Manajemen Risiko</div>
                  </div>
                </div>
                <p className="max-w-md text-[13px] leading-relaxed text-[#4a5a75]">
                  Sistem informasi internal Balai Besar Pengawas Obat dan Makanan di Mataram untuk penyelenggaraan manajemen
                  risiko terintegrasi, transparan, dan akuntabel guna mendukung pengawasan obat dan makanan yang optimal di
                  Provinsi Nusa Tenggara Barat.
                </p>
                <div className="text-[12px] text-[#4a5a75]">
                  Bagian dari ekosistem layanan terpadu <span className="font-bold text-[#0b1a33]">PERCEPAT</span>
                </div>
              </div>

              <div className="space-y-3 text-[13px] md:col-span-4">
                <Eyebrow>Kantor &amp; kontak</Eyebrow>
                <div className="space-y-2 text-[#33415c]">
                  <p>Jl. Cendrawasih No. 8, Karang Taliwang, Kec. Cakranegara, Kota Mataram, Nusa Tenggara Barat 83239</p>
                  <p>Telepon: (0370) 621926</p>
                  <p>Email: bpom_mataram@pom.go.id</p>
                </div>
              </div>

              <div className="space-y-3 text-[13px] md:col-span-3">
                <Eyebrow>Navigasi</Eyebrow>
                <ul className="space-y-2 text-[#33415c]">
                  <li>
                    <Link href="/simanris/dashboard" className="hover:text-[#0b1a33]">
                      Dashboard
                    </Link>
                  </li>
                  <li>
                    <Link href="/simanris/survei" className="hover:text-[#0b1a33]">
                      Survei MR
                    </Link>
                  </li>
                  <li>
                    <Link href="/simanris/usulan-risiko" className="hover:text-[#0b1a33]">
                      Usulan Risiko
                    </Link>
                  </li>
                  <li>
                    <Link href="/" className="hover:text-[#0b1a33]">
                      Kembali ke Portal Percepat
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
            <div className="lg-mono relative z-10 mt-10 border-t border-white/70 pt-6 text-[11px] uppercase tracking-[0.16em] text-[#4a5a75]">
              © {COPYRIGHT_YEAR} Balai Besar Pengawas Obat dan Makanan di Mataram
            </div>
          </Glass>
        </footer>
      </div>
    </RefractProvider>
  );
}
