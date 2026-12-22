"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { Ubuntu } from "next/font/google";
import arConfig from "./arConfig";
import { startInsideLabAR } from "./arEngine";
import { pasangSkalaLayar } from "./arLayar";
import "./insidelab-ar.css";

/*
 * InsideLab AR: postcard AR marker-based (MindAR 1.2.5 + A-Frame 1.5.0).
 * Komponen ini hanya berisi tampilan (layar onboarding, petunjuk, scan AR, detail).
 * Logika AR ada di arEngine.js, konten (teks, model, marker) ada di arConfig.js.
 */

const ubuntu = Ubuntu({
    weight: ["400", "500", "700"],
    subsets: ["latin"],
    variable: "--font-ubuntu",
    display: "swap",
});

const AFRAME_SRC = "https://aframe.io/releases/1.5.0/aframe.min.js";
const MINDAR_SRC = "https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-aframe.prod.js";

declare global {
    interface Window {
        AFRAME?: unknown;
    }
}

// Muat script sekali saja (kalau pengguna keluar-masuk /ar, script tidak dimuat ulang)
function muatScript(src: string) {
    return new Promise<void>((resolve, reject) => {
        const ada = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
        if (ada) {
            if (ada.dataset.siap === "1") return resolve();
            ada.addEventListener("load", () => resolve(), { once: true });
            ada.addEventListener("error", () => reject(new Error(src)), { once: true });
            return;
        }
        const s = document.createElement("script");
        s.src = src;
        s.async = false;
        s.addEventListener("load", () => { s.dataset.siap = "1"; resolve(); }, { once: true });
        s.addEventListener("error", () => reject(new Error(src)), { once: true });
        document.head.appendChild(s);
    });
}

const IkonKembali = ({ size }: { size: number }) => (
    <svg viewBox="0 0 24 24" width={size} height={size}>
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

export default function InsideLabAR() {
    const rootRef = useRef<HTMLDivElement>(null);
    const hentikanRef = useRef<(() => void) | null>(null);

    // Teks & tombol tetap terbaca walau HP memakai mode "Situs desktop"
    useLayoutEffect(() => pasangSkalaLayar(), []);

    // Hentikan AR SEBELUM React melepas elemen dari halaman (layout effect jalan lebih dulu),
    // supaya A-Frame/MindAR tidak error saat scene-nya dilepas.
    useLayoutEffect(() => () => {
        hentikanRef.current?.();
        hentikanRef.current = null;
    }, []);

    useEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        let batal = false;
        document.documentElement.classList.add("insidelab-ar-aktif");

        (async () => {
            try {
                await muatScript(AFRAME_SRC);
                await muatScript(MINDAR_SRC);
            } catch (e) {
                console.error("Gagal memuat library AR:", e);
                const txt = root.querySelector<HTMLElement>("#preload-txt");
                if (txt) txt.textContent = "Gagal memuat library AR. Cek koneksi internet lalu muat ulang halaman.";
                return;
            }
            if (batal) return;
            hentikanRef.current = startInsideLabAR(root, arConfig, { fontFamily: ubuntu.style.fontFamily });
        })();

        return () => {
            batal = true;
            hentikanRef.current?.();
            hentikanRef.current = null;
            document.documentElement.classList.remove("insidelab-ar-aktif");
        };
    }, []);

    return (
        <div ref={rootRef} className={`insidelab-ar ${ubuntu.variable}`}>
            {/* ===== LAYAR 1: Onboarding (sekalian preload model di belakang layar) ===== */}
            <section id="onboard" className="screen light">
                <div className="ob-wrap">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="ob-logo" src="/assets/images/ar/img_009_logo-bpom.webp" alt="Logo Badan POM" />
                    <h1 className="brand">
                        <span id="app-judul">{arConfig.app.judul}</span>
                        <small id="app-sub">{arConfig.app.subjudul}</small>
                    </h1>
                    <div className="ob-stage">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img className="ob-maskot" src="/assets/images/ar/img_010_maskot.webp" alt="Maskot InsideLab memegang tablet" />
                        <div className="ob-platform"></div>
                    </div>
                    <div id="preload" className="preload" aria-live="polite">
                        <div className="bar"><i id="preload-bar"></i></div>
                        <span id="preload-txt">Menyiapkan konten…</span>
                    </div>
                    <button id="btn-berikutnya" className="ar-btn pill soft">Berikutnya</button>
                </div>
            </section>

            {/* ===== LAYAR 2: Petunjuk penggunaan ===== */}
            <section id="petunjuk" className="screen dark" hidden>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="orn atas" src="/assets/images/ar/img_003_ornamen-lab-atas.webp" alt="" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="orn bawah" src="/assets/images/ar/img_004_ornamen-lab-bawah.webp" alt="" />
                <div className="ar-card">
                    <h2 className="grad">Petunjuk<br />Penggunaan</h2>
                    <ol className="ar-steps">
                        <li>Izinkan Hak Akses Kamera untuk Website</li>
                        <li>Arahkan kamera HP ke gambar postcard</li>
                        <li>
                            Tekan <b>Kunci posisi</b>. Alat tetap tampil walau kamera tidak lagi
                            menghadap postcard
                        </li>
                        <li>Cubit dua jari untuk zoom, ketuk bagian alat untuk lihat detailnya.</li>
                        <li>
                            Tekan <b>Alur proses</b> untuk melihat cara kerja alat langkah demi
                            langkah.
                        </li>
                    </ol>
                    <p id="intro-warn" className="warn" hidden></p>
                    <div className="card-actions">
                        <button id="btn-mulai" className="ar-btn solid">Mulai</button>
                        <button id="btn-kembali-ob" className="ar-btn ar-outline">Kembali</button>
                    </div>
                </div>
            </section>

            {/* ===== LAYAR ERROR: kamera ditolak / tidak didukung ===== */}
            <section id="error" className="screen dark" hidden>
                <div className="ar-card">
                    <h2 id="error-judul" className="grad">Kamera tidak bisa dibuka</h2>
                    <p id="error-isi"></p>
                    <ul id="error-langkah" className="ar-steps"></ul>
                    <div className="card-actions">
                        <button id="btn-coba-lagi" className="ar-btn solid">Coba lagi</button>
                    </div>
                </div>
            </section>

            {/* ===== LAYAR 3: Scan AR (kamera + overlay UI) ===== */}
            <section id="ar">
                {/* <a-scene> dibuat oleh arEngine.js setelah A-Frame & MindAR termuat */}
                <div id="ar-scene-host"></div>

                {/* Bar atas: tombol kembali + nama alat */}
                <header id="topbar" className="topbar" hidden>
                    <button id="btn-kembali-scan" className="btn-round ar-glass" aria-label="Kembali">
                        <IkonKembali size={22} />
                    </button>
                    <div id="name-chip" className="name-chip">
                        <span className="ikon" aria-hidden="true">
                            <svg viewBox="0 0 48 48" width="30" height="30">
                                <g fill="#3d5bd9">
                                    <rect x="20" y="4" width="8" height="18" rx="2" />
                                    <rect x="18" y="2" width="12" height="5" rx="2" />
                                    <path d="M28 14a12 12 0 0 1 4 22h-4v-4a8 8 0 0 0 0-14z" />
                                    <rect x="22" y="22" width="4" height="6" />
                                    <rect x="14" y="30" width="20" height="4" rx="1.5" />
                                    <rect x="10" y="40" width="28" height="5" rx="2" />
                                    <rect x="21" y="34" width="5" height="7" />
                                </g>
                            </svg>
                        </span>
                        <strong id="chip-nama">Cari postcard…</strong>
                    </div>
                </header>

                {/* Bingkai scan */}
                <div id="scan-guide" className="scan-guide" hidden>
                    <div className="frame">
                        <span></span><span></span><span></span><span></span>
                        <div className="scanline"></div>
                    </div>
                    <p className="scan-txt">Arahkan kamera ke <b>gambar postcard</b></p>
                    <p id="scan-tips" className="scan-tips" hidden>
                        Tips: cahaya cukup terang, jarak 20–40 cm, postcard tidak terlipat
                        atau memantul.
                    </p>
                </div>

                <div id="toast" className="ar-toast" hidden></div>

                {/* Aksi saat postcard terdeteksi */}
                <nav id="actions" className="actions" hidden>
                    <div className="chips">
                        <button className="chip" data-act="diagram" aria-controls="sheet-diagram">Alur proses</button>
                        <button className="chip" data-act="anim" aria-pressed="true" hidden>Jeda animasi</button>
                        <button className="chip" data-act="putar" aria-pressed="false">Putar model</button>
                        <button className="chip" data-act="kunci" aria-pressed="false">Kunci posisi</button>
                        <button className="chip" data-act="bongkar" aria-pressed="false" hidden>Bongkar</button>
                    </div>
                    <button className="link-pill" data-act="detail">Lihat Penjelasan Lengkap</button>
                </nav>

                {/* Panel alur proses (sorot bagian 3D) */}
                <aside id="sheet-diagram" className="sheet" hidden>
                    <div className="sheet-head">
                        <h3 id="diag-judul">Alur proses</h3>
                        <button className="x" data-close aria-label="Tutup">×</button>
                    </div>
                    <div className="sheet-body">
                        <ol id="diag-flow" className="flow"></ol>
                        <div id="diag-detail" className="diag-detail"></div>
                        <div className="row">
                            <button id="diag-prev" className="ar-btn small ar-outline" aria-label="Sebelumnya">‹</button>
                            <button id="diag-play" className="ar-btn small solid" aria-pressed="false">Putar alur</button>
                            <button id="diag-next" className="ar-btn small ar-outline" aria-label="Berikutnya">›</button>
                        </div>
                    </div>
                </aside>

                {/* Panel fokus modul (muncul saat bagian alat diketuk) */}
                <aside id="sheet-modul" className="sheet sheet-modul" hidden>
                    <div className="sheet-head">
                        <h3 id="mod-nama">Bagian alat</h3>
                        <button className="x" data-tutup-fokus aria-label="Tutup">×</button>
                    </div>
                    <div className="sheet-body">
                        <p id="mod-langkah" className="mod-langkah" hidden></p>
                        <p id="mod-isi" className="diag-detail"></p>
                        <div className="row">
                            <button className="ar-btn small solid" data-tutup-fokus>‹ Kembali ke alat utuh</button>
                        </div>
                    </div>
                </aside>
            </section>

            {/* ===== LAYAR 4: Detail (Lihat Penjelasan Lengkap) ===== */}
            <section id="detail" className="screen light scroll" hidden>
                <div className="dt-wrap">
                    <header className="dt-head">
                        <button className="btn-round soft" data-tutup-detail aria-label="Kembali">
                            <IkonKembali size={26} />
                        </button>
                        <h2>Detail</h2>
                    </header>
                    <figure id="dt-gambar" className="dt-gambar">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img alt="" />
                    </figure>
                    <h1 id="dt-nama" className="dt-nama"></h1>
                    <p id="dt-panjang" className="dt-panjang"></p>
                    <p className="dt-lokasi">
                        <svg viewBox="0 0 24 24" width="30" height="30">
                            <path
                                fill="#1f4a57"
                                d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"
                            />
                        </svg>
                        <span id="dt-lokasi">Penempatan Lab</span>
                    </p>
                    <hr />
                    <ol id="dt-timeline" className="ar-timeline"></ol>
                    <button className="ar-btn pill soft wide" data-tutup-detail>
                        Kembali <span className="chev">›››</span>
                    </button>
                </div>
            </section>
        </div>
    );
}
