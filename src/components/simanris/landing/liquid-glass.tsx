"use client";

import { motion, useReducedMotion } from "framer-motion";

/**
 * Gaya "liquid glass" untuk landing SIMANRIS.
 * Warna hanya dari palet BBPOM (biru #004281 / #003366 / #005baa + putih).
 *
 * Kelas yang tersedia (dipakai di simanris-landing-view.tsx):
 *  - lg-glass       : panel kaca (blur + rim light + highlight tepi)
 *  - lg-refract     : tambahan refraksi SVG, aktif hanya bila container punya
 *                     kelas lg-refract-on (Chromium modern, bukan browser lama)
 *  - lg-hover       : efek hover lembut pada panel
 *  - lg-btn-primary : tombol utama (kaca putih, teks biru BBPOM)
 *  - lg-btn-ghost   : tombol sekunder (kaca gelap, teks putih)
 *
 * Fallback: browser lama (html.legacy-win), atau pengguna yang meminta
 * "reduce transparency", mendapat panel biru pekat tanpa blur.
 */
const LIQUID_GLASS_CSS = `
.lg-glass {
  background: linear-gradient(135deg, rgba(255,255,255,0.16), rgba(255,255,255,0.05));
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  backdrop-filter: blur(18px) saturate(160%);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.45),
    inset 0 -1px 0 rgba(255,255,255,0.06),
    0 14px 44px rgba(0,22,54,0.38);
}
.lg-glass::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  pointer-events: none;
  background: linear-gradient(135deg,
    rgba(255,255,255,0.75),
    rgba(255,255,255,0.08) 35%,
    rgba(255,255,255,0.04) 65%,
    rgba(255,255,255,0.5));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
}
.lg-refract-on .lg-refract {
  -webkit-backdrop-filter: none;
  backdrop-filter: url(#lg-refract) blur(8px) saturate(170%);
}
.lg-hover { transition: background 0.3s ease, box-shadow 0.3s ease; }
.lg-hover:hover {
  background: linear-gradient(135deg, rgba(255,255,255,0.24), rgba(255,255,255,0.09));
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.6),
    inset 0 -1px 0 rgba(255,255,255,0.1),
    0 18px 52px rgba(0,22,54,0.45);
}
.lg-btn-primary,
.lg-btn-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.875rem;
  font-weight: 700;
  transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}
.lg-btn-primary {
  color: #004281;
  background: linear-gradient(180deg, rgba(255,255,255,0.97), rgba(222,238,255,0.9));
  border: 1px solid rgba(255,255,255,0.8);
  box-shadow: inset 0 1px 0 #fff, 0 10px 28px rgba(0,22,54,0.35);
}
.lg-btn-primary:hover {
  background: linear-gradient(180deg, #fff, rgba(235,246,255,0.96));
  box-shadow: inset 0 1px 0 #fff, 0 14px 34px rgba(0,22,54,0.45);
}
.lg-btn-ghost {
  color: #fff;
  background: linear-gradient(180deg, rgba(255,255,255,0.16), rgba(0,30,70,0.32));
  border: 1px solid rgba(255,255,255,0.35);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.4), 0 8px 22px rgba(0,22,54,0.3);
}
.lg-btn-ghost:hover { background: linear-gradient(180deg, rgba(255,255,255,0.26), rgba(0,30,70,0.32)); }
.lg-btn-ghost:disabled { opacity: 0.5; cursor: not-allowed; }

html.legacy-win .lg-glass,
html.legacy-win .lg-btn-primary,
html.legacy-win .lg-btn-ghost {
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
html.legacy-win .lg-glass { background: rgba(0,51,102,0.82); }
@media (prefers-reduced-transparency: reduce) {
  .lg-glass { -webkit-backdrop-filter: none; backdrop-filter: none; background: rgba(0,51,102,0.9); }
  .lg-refract-on .lg-refract { backdrop-filter: none; }
}
`;

/** <style> + definisi filter refraksi. Render sekali di dalam container landing. */
export function LiquidGlassDefs() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: LIQUID_GLASS_CSS }} />
      <svg
        aria-hidden="true"
        focusable="false"
        width="0"
        height="0"
        className="pointer-events-none absolute"
      >
        <defs>
          <filter
            id="lg-refract"
            x="-5%"
            y="-5%"
            width="110%"
            height="110%"
            colorInterpolationFilters="sRGB"
          >
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.006 0.009"
              numOctaves={2}
              seed={7}
              result="noise"
            />
            <feGaussianBlur in="noise" stdDeviation="3" result="map" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale={38}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>
    </>
  );
}

/**
 * Latar tetap: gradasi biru BBPOM + bola cahaya + kisi tipis.
 * Konten di belakang inilah yang "dibiaskan" oleh panel kaca.
 */
export function LiquidBackground() {
  const reduce = useReducedMotion();
  const drift = (x: number, y: number, d: number) =>
    reduce
      ? {}
      : {
          animate: { x: [0, x, 0], y: [0, y, 0] },
          transition: { duration: d, repeat: Infinity, ease: "easeInOut" as const },
        };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[linear-gradient(160deg,#001a38_0%,#003366_38%,#004281_68%,#0a5fb0_100%)]"
    >
      <motion.div
        {...drift(60, 40, 18)}
        className="absolute -left-32 -top-24 h-[520px] w-[520px] rounded-full bg-[#4da3e0]/40 blur-3xl"
      />
      <motion.div
        {...drift(-70, -50, 22)}
        className="absolute -bottom-40 -right-24 h-[640px] w-[640px] rounded-full bg-[#0a6ccf]/55 blur-3xl"
      />
      <motion.div
        {...drift(40, -60, 26)}
        className="absolute left-1/2 top-1/3 h-[360px] w-[360px] -translate-x-1/2 rounded-full bg-[#9fd0ff]/20 blur-3xl"
      />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]" />
    </div>
  );
}
