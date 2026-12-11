"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/**
 * Liquid glass terang untuk landing SIMANRIS.
 *
 * Refraksi asli: setiap panel kaca membuat peta displacement sendiri (sesuai ukuran & radius sudutnya)
 * lewat <canvas>, lalu memakai filter SVG pada backdrop-filter. Kanal merah/hijau/biru dibiaskan dengan
 * kekuatan sedikit berbeda sehingga tepi kaca memunculkan efek prisma.
 *
 * Refraksi SVG hanya jalan di Chromium modern. Browser lain otomatis memakai kaca blur biasa,
 * dan pengguna yang meminta "reduce transparency" atau browser lama (html.legacy-win) mendapat panel pekat.
 */

// ---------------------------------------------------------------------------
// Konteks: apakah refraksi SVG boleh dipakai
// ---------------------------------------------------------------------------
const RefractContext = createContext(false);

function detectRefract(): boolean {
  try {
    const legacy = document.documentElement.classList.contains("legacy-win");
    const chromium = /Chrome\/\d+/.test(navigator.userAgent) && !/Firefox\//.test(navigator.userAgent);
    const reduced = window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
    const supported = typeof CSS !== "undefined" && CSS.supports("backdrop-filter", "url(#lg) blur(1px)");
    return !legacy && chromium && supported && !reduced;
  } catch {
    return false;
  }
}
const noopSubscribe = () => () => {};

/** Dukungan refraksi SVG (tanpa setState di dalam effect). Server: selalu false. */
export function useRefractSupport(): boolean {
  return useSyncExternalStore(noopSubscribe, detectRefract, () => false);
}

export function RefractProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <RefractContext.Provider value={enabled}>{children}</RefractContext.Provider>;
}

// ---------------------------------------------------------------------------
// Peta displacement: normal tepi persegi membulat (SDF), makin kuat mendekati tepi
// ---------------------------------------------------------------------------
const MAP_CACHE = new Map<string, string>();

function makeDisplacementMap(w: number, h: number, radius: number, bezel: number, magnify: boolean): string {
  const key = `${w}x${h}r${radius}b${bezel}${magnify ? "m" : ""}`;
  const hit = MAP_CACHE.get(key);
  if (hit) return hit;

  // Peta dibuat setengah resolusi lalu direntangkan feImage (cukup halus, jauh lebih ringan).
  const s = 0.5;
  const cw = Math.max(2, Math.ceil(w * s));
  const ch = Math.max(2, Math.ceil(h * s));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(cw, ch);
  const data = img.data;

  const hx = w / 2;
  const hy = h / 2;
  const r = Math.min(radius, hx, hy);
  const b = Math.max(1, Math.min(bezel, hx, hy));

  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const px = (x + 0.5) / s - hx;
      const py = (y + 0.5) / s - hy;
      const qx = Math.abs(px) - (hx - r);
      const qy = Math.abs(py) - (hy - r);
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const sdf = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
      const inside = -sdf; // jarak ke tepi (positif = di dalam)

      let nx = 0;
      let ny = 0;
      if (qx > 0 && qy > 0) {
        const len = Math.hypot(qx, qy) || 1;
        nx = (qx / len) * Math.sign(px);
        ny = (qy / len) * Math.sign(py);
      } else if (qx > qy) {
        nx = Math.sign(px);
      } else {
        ny = Math.sign(py);
      }

      const t = inside >= b || inside <= 0 ? (inside <= 0 ? 1 : 0) : 1 - inside / b;
      const mag = Math.pow(t, 1.8) * (magnify ? -1 : 1); // profil cembung: kuat di tepi, nol di tengah
      const i = (y * cw + x) * 4;
      data[i] = 128 + nx * mag * 127;
      data[i + 1] = 128 + ny * mag * 127;
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL();
  if (MAP_CACHE.size > 60) MAP_CACHE.clear();
  MAP_CACHE.set(key, url);
  return url;
}

export interface GlassOptions {
  /** Radius sudut panel dalam px (999 = pil/lingkaran). */
  radius: number;
  /** Lebar area tepi yang membiaskan (px). Lensa penuh: setengah ukuran. */
  bezel?: number;
  /** Kekuatan pembiasan (px). */
  strength?: number;
  /** Blur tambahan di balik kaca (px). */
  blur?: number;
  /** true = membiaskan ke dalam (efek lensa pembesar). */
  magnify?: boolean;
}

/**
 * Pasang refraksi pada elemen. Kembalikan ref, style (backdrop-filter) dan <svg> filter
 * yang harus dirender di dalam elemen tersebut.
 */
export function useGlass<T extends HTMLElement = HTMLDivElement>({ radius, bezel = 16, strength = 34, blur = 1.5, magnify = false }: GlassOptions) {
  // Callback ref berbasis state (bukan useRef) agar tidak ada nilai ref yang dibaca saat render.
  const [node, setNode] = useState<T | null>(null);
  const enabled = useContext(RefractContext);
  const rawId = useId();
  const filterId = `lg${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const [map, setMap] = useState<{ url: string; w: number; h: number } | null>(null);

  useEffect(() => {
    const el = node;
    if (!enabled || !el) return;
    const build = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      if (w < 8 || h < 8) return;
      setMap((prev) => (prev && prev.w === w && prev.h === h ? prev : { url: makeDisplacementMap(w, h, radius, bezel, magnify), w, h }));
    };
    // Peta awal dibuat asinkron (bukan setState langsung di effect) dan diperbarui saat ukuran berubah.
    const first = window.setTimeout(build, 0);
    const ro = new ResizeObserver(build);
    ro.observe(el);
    return () => {
      window.clearTimeout(first);
      ro.disconnect();
    };
  }, [enabled, node, radius, bezel, magnify]);

  const active = enabled && map && map.url;
  const style: CSSProperties | undefined = active
    ? { backdropFilter: `url(#${filterId}) blur(${blur}px) saturate(1.6) brightness(1.04)` }
    : undefined;

  const defs = active ? (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="pointer-events-none absolute">
      <filter
        id={filterId}
        x="0"
        y="0"
        width={map.w}
        height={map.h}
        filterUnits="userSpaceOnUse"
        primitiveUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        <feImage href={map.url} x="0" y="0" width={map.w} height={map.h} preserveAspectRatio="none" result="map" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale={strength} xChannelSelector="R" yChannelSelector="G" result="dr" />
        <feColorMatrix in="dr" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale={strength * 1.07} xChannelSelector="R" yChannelSelector="G" result="dg" />
        <feColorMatrix in="dg" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g" />
        <feDisplacementMap in="SourceGraphic" in2="map" scale={strength * 1.14} xChannelSelector="R" yChannelSelector="G" result="db" />
        <feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
        <feBlend in="r" in2="g" mode="screen" result="rg" />
        <feBlend in="rg" in2="b" mode="screen" />
      </filter>
    </svg>
  ) : null;

  // Sengaja tidak dinamai "ref": React Compiler menganggap properti bernama ref sebagai ref dan melarang dibaca saat render.
  return { attach: setNode, style, defs };
}

/** Panel kaca siap pakai (div). */
export function Glass({
  children,
  className = "",
  radius = 24,
  bezel,
  strength,
  blur,
  style,
  ...rest
}: GlassOptions & { children?: ReactNode; className?: string; style?: CSSProperties } & Omit<
    HTMLAttributes<HTMLDivElement>,
    "style" | "className" | "children"
  >) {
  const glass = useGlass<HTMLDivElement>({ radius, bezel, strength, blur });
  return (
    <div
      ref={glass.attach}
      className={`lg-glass ${className}`}
      style={{ borderRadius: radius >= 999 ? 9999 : radius, ...style, ...glass.style }}
      {...rest}
    >
      {glass.defs}
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Gaya global landing (kelas lg-*) + font
// ---------------------------------------------------------------------------
const CSS_TEXT = `
@layer components {
.lg-root { --lg-ink: #0b1a33; --lg-muted: #4a5a75; --lg-brand: #004281; --lg-brand-2: #005baa; }
.lg-display { font-family: "Schibsted Grotesk", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif; }
.lg-mono { font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }

.lg-glass {
  position: relative;
  isolation: isolate;
  background: linear-gradient(140deg, rgba(255,255,255,0.52), rgba(255,255,255,0.2));
  -webkit-backdrop-filter: blur(16px) saturate(160%);
  backdrop-filter: blur(16px) saturate(160%);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.9),
    inset 0 -1px 0 rgba(255,255,255,0.35),
    inset 0 0 0 1px rgba(255,255,255,0.45),
    0 10px 40px -8px rgba(22,52,110,0.18);
}
.lg-glass::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  pointer-events: none;
  background: linear-gradient(135deg, rgba(255,255,255,0.95), rgba(255,255,255,0.15) 38%, rgba(255,255,255,0.05) 62%, rgba(255,255,255,0.7));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  z-index: 1;
}
.lg-tile {
  position: relative;
  background: linear-gradient(160deg, rgba(255,255,255,0.78), rgba(255,255,255,0.5));
  box-shadow: inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,0.8), 0 6px 20px -10px rgba(22,52,110,0.22);
}
.lg-glass-clear { background: linear-gradient(140deg, rgba(255,255,255,0.18), rgba(255,255,255,0.04)); }
.lg-hover { transition: transform .35s cubic-bezier(.16,1,.3,1), box-shadow .35s ease; }
.lg-hover:hover {
  transform: translateY(-3px);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.95),
    inset 0 0 0 1px rgba(255,255,255,0.55),
    0 18px 50px -10px rgba(22,52,110,0.26);
}

.lg-btn-dark, .lg-btn-light {
  display: inline-flex; align-items: center; justify-content: center; gap: .5rem;
  border-radius: 9999px; font-weight: 600; letter-spacing: -0.01em;
  transition: transform .2s ease, box-shadow .2s ease, background .2s ease;
}
.lg-btn-dark {
  color: #fff;
  background: linear-gradient(180deg, #16284a, #0b1a33);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 10px 24px -8px rgba(11,26,51,0.55);
}
.lg-btn-dark:hover { transform: translateY(-1px); box-shadow: inset 0 1px 0 rgba(255,255,255,0.22), 0 14px 30px -8px rgba(11,26,51,0.6); }
.lg-btn-light {
  color: var(--lg-ink);
  background: linear-gradient(180deg, rgba(255,255,255,0.75), rgba(255,255,255,0.42));
  -webkit-backdrop-filter: blur(14px) saturate(160%);
  backdrop-filter: blur(14px) saturate(160%);
  box-shadow: inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,0.7), 0 8px 22px -10px rgba(22,52,110,0.3);
}
.lg-btn-light:hover { transform: translateY(-1px); background: linear-gradient(180deg, rgba(255,255,255,0.9), rgba(255,255,255,0.55)); }
.lg-btn-light:disabled, .lg-btn-dark:disabled { opacity: .55; cursor: not-allowed; transform: none; }

.lg-gradient-text {
  background: linear-gradient(100deg, #1d4ed8 0%, #0ea5e9 38%, #14b8a6 68%, #f59e0b 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.lg-grab { cursor: grab; touch-action: none; }
.lg-grab:active { cursor: grabbing; }

html.legacy-win .lg-glass, html.legacy-win .lg-btn-light {
  -webkit-backdrop-filter: none !important; backdrop-filter: none !important; background: rgba(255,255,255,0.92);
}
@media (prefers-reduced-transparency: reduce) {
  .lg-glass, .lg-btn-light { -webkit-backdrop-filter: none !important; backdrop-filter: none !important; background: rgba(255,255,255,0.94); }
}
}
`;

/** Gaya + font landing. Render sekali di dalam container landing. */
export function LiquidGlassStyles() {
  return (
    <>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;600&family=Schibsted+Grotesk:wght@400;500;600;700;800;900&display=swap"
        precedence="default"
      />
      <style dangerouslySetInnerHTML={{ __html: CSS_TEXT }} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Latar: gradasi pastel bergerak + kata raksasa samar (yang ikut dibiaskan kaca)
// ---------------------------------------------------------------------------
const WORDS: { text: string; className: string; drift: [number, number]; d: number }[] = [
  { text: "risiko", className: "left-[-2%] top-[9%] text-[15vw] sm:text-[9rem]", drift: [30, 12], d: 26 },
  { text: "kendali", className: "right-[-3%] top-[3%] text-[13vw] sm:text-[8rem]", drift: [-26, 18], d: 30 },
  { text: "mitigasi", className: "left-[22%] top-[34%] text-[12vw] sm:text-[7rem]", drift: [22, -16], d: 34 },
  { text: "residual", className: "right-[-2%] top-[46%] text-[14vw] sm:text-[8.5rem]", drift: [-30, -10], d: 28 },
  { text: "uji", className: "left-[4%] top-[58%] text-[18vw] sm:text-[10rem]", drift: [18, 20], d: 24 },
  { text: "survei", className: "left-[30%] top-[78%] text-[12vw] sm:text-[7.5rem]", drift: [-20, 14], d: 32 },
  { text: "usulan", className: "right-[6%] top-[84%] text-[11vw] sm:text-[6.5rem]", drift: [24, -12], d: 29 },
];

export function LiquidBackground() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const wordsY = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["0%", "-18%"]);

  const drift = (x: number, y: number, d: number) =>
    reduce
      ? {}
      : {
          animate: { x: [0, x, 0], y: [0, y, 0] },
          transition: { duration: d, repeat: Infinity, ease: "easeInOut" as const },
        };

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#eef3fb]">
      {/* Gradasi aurora pastel (biru BBPOM, langit, toska, kuning lembut) */}
      <motion.div {...drift(80, 50, 22)} className="absolute -left-[12%] -top-[18%] h-[70vh] w-[60vw] rounded-full bg-[#8fb5ff] opacity-70 blur-[110px]" />
      <motion.div {...drift(-70, 60, 26)} className="absolute -right-[10%] top-[8%] h-[65vh] w-[50vw] rounded-full bg-[#bfe3ff] opacity-80 blur-[110px]" />
      <motion.div {...drift(60, -50, 30)} className="absolute bottom-[-18%] left-[18%] h-[60vh] w-[55vw] rounded-full bg-[#ffd9a3] opacity-60 blur-[120px]" />
      <motion.div {...drift(-50, -40, 28)} className="absolute bottom-[-10%] right-[-8%] h-[55vh] w-[45vw] rounded-full bg-[#a7ecdf] opacity-70 blur-[110px]" />
      <motion.div {...drift(40, 40, 34)} className="absolute left-[38%] top-[30%] h-[40vh] w-[34vw] rounded-full bg-[#d9ccff] opacity-50 blur-[100px]" />

      {/* Kata raksasa samar */}
      <motion.div style={{ y: wordsY }} className="absolute inset-0">
        {WORDS.map((w) => (
          <motion.span
            key={w.text}
            {...drift(w.drift[0], w.drift[1], w.d)}
            className={`lg-display absolute select-none font-extrabold leading-none tracking-[-0.06em] text-[#0b1a33]/[0.07] ${w.className}`}
          >
            {w.text}
          </motion.span>
        ))}
      </motion.div>

      {/* Butiran halus agar gradasi tidak tampak "plastik" */}
      <div className="absolute inset-0 opacity-[0.035] [background-image:radial-gradient(#0b1a33_1px,transparent_1px)] [background-size:3px_3px]" />
    </div>
  );
}
