/*
 * arLayar.ts — antisipasi mode "Situs desktop" di HP.
 *
 * Di mode itu browser HP mengabaikan <meta viewport> dan menganggap layar selebar ~980px, lalu
 * seluruh halaman dikecilkan supaya muat. Akibatnya teks 18px terlihat seperti 8px.
 * Di sini dihitung berapa kali halaman dikecilkan, lalu hasilnya dipasang sebagai variabel CSS
 * `--ar-skala` di <html>. Semua ukuran di insidelab-ar.css dikalikan variabel itu (lewat `--u`).
 * Mode normal, tablet, dan laptop: nilainya 1 (tidak ada yang berubah).
 */

const layarSentuh = () =>
    navigator.maxTouchPoints > 0 && window.matchMedia("(pointer: coarse)").matches;

function hitungSkala() {
    if (!layarSentuh()) return 1;
    const lebar = document.documentElement.clientWidth;
    const mendatar = lebar > window.innerHeight;
    const { width: w, height: h } = window.screen;
    // iPhone selalu melaporkan screen.width versi tegak, jadi pilih sisi sesuai arah layar
    const lebarAsli = mendatar ? Math.max(w, h) : Math.min(w, h);
    if (!lebar || !lebarAsli) return 1;
    const skala = lebar / lebarAsli;
    return skala > 1.15 ? Math.min(skala, 3) : 1;
}

/** Pasang & perbarui `--ar-skala`. Mengembalikan fungsi pembersih. */
export function pasangSkalaLayar() {
    const html = document.documentElement;
    const perbarui = () => html.style.setProperty("--ar-skala", hitungSkala().toFixed(3));
    perbarui();
    window.addEventListener("resize", perbarui);
    return () => {
        window.removeEventListener("resize", perbarui);
        html.style.removeProperty("--ar-skala");
    };
}

/** Skala yang sedang berlaku (dipakai arEngine.js untuk jarak geser/ketuk jari). */
export function skalaLayar() {
    return parseFloat(document.documentElement.style.getPropertyValue("--ar-skala")) || 1;
}
