"use client";

import { useState } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    BookOpen,
    Car,
    CheckCircle2,
    ClipboardList,
    FilePlus2,
    Image as ImageIcon,
    Printer,
    QrCode,
    Search,
    ShieldCheck,
    Trash2,
    Wrench,
} from "lucide-react";

const HANDBOOK_IMG_BASE = "/assets/images/simpel-bmn/handbook";

function HandbookScreenshot({
    filename,
    caption,
    hint,
}: {
    filename: string;
    caption: string;
    hint: string;
}) {
    const [missing, setMissing] = useState(false);
    const [zoomed, setZoomed] = useState(false);
    const src = `${HANDBOOK_IMG_BASE}/${filename}`;

    return (
        <figure className="mt-4">
            {missing ? (
                <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
                    <ImageIcon className="h-8 w-8 text-slate-400" />
                    <p className="mt-2 text-xs font-bold text-slate-700">
                        Slot Screenshot: <code>{filename}</code>
                    </p>
                    <p className="mt-1 max-w-md text-[11px] text-slate-500">
                        {hint}
                    </p>
                    <p className="mt-1.5 rounded-md bg-slate-200/70 px-2.5 py-0.5 font-mono text-[10.5px] text-slate-700">
                        public/assets/images/simpel-bmn/handbook/{filename}
                    </p>
                </div>
            ) : (
                <div
                    onClick={() => setZoomed(true)}
                    title="Klik untuk memperbesar gambar"
                    className="group relative cursor-zoom-in overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-xs transition hover:shadow-md"
                >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={src}
                        alt={caption}
                        onError={() => setMissing(true)}
                        className="max-h-[420px] w-full object-contain bg-white"
                    />
                </div>
            )}
            <figcaption className="mt-2 text-center text-[11.5px] font-medium text-slate-500">
                {caption}
            </figcaption>

            {zoomed && !missing && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-4 backdrop-blur-xs print:hidden"
                    onClick={() => setZoomed(false)}
                >
                    <div className="relative max-h-[92vh] max-w-6xl overflow-auto rounded-2xl bg-white p-2 shadow-2xl">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt={caption} className="max-h-[85vh] w-auto object-contain rounded-xl" />
                        <p className="py-2 text-center text-xs font-semibold text-slate-700">{caption}</p>
                    </div>
                </div>
            )}
        </figure>
    );
}

const ALUR_PEMELIHARAAN = [
    {
        step: "1",
        title: "Pengisian Form Pengajuan",
        actor: "Pelapor (Pegawai)",
        desc: "Buka menu Ajukan Pemeliharaan, pilih tipe barang (Alat Lab, Non-Alat Lab, atau Non-BMN). Cari barang berdasarkan nama, merek, kode barang, atau NUP (atau scan QR Code BMN), tuliskan keluhan kerusakan, unggah bukti foto, lalu klik Ajukan Pemeliharaan.",
    },
    {
        step: "2",
        title: "Verifikasi KaTim / KaTU",
        actor: "KaTim Pengujian / KaTU",
        desc: "Pengajuan Alat Lab diteruskan ke Ketua Tim (KaTim) yang dipilih. Pengajuan BMN Non-Alat Lab dan Non-BMN diteruskan otomatis ke Kepala Tata Usaha (KaTU) untuk ditinjau dan didisposisikan.",
    },
    {
        step: "3",
        title: "Persetujuan Kepala Balai",
        actor: "Kepala Balai",
        desc: "Setelah disetujui KaTim/KaTU, disposisi diteruskan ke Kepala Balai untuk memilih dan menugaskan Petugas BMN / IT / Teknisi yang bertanggung jawab melakukan tindak lanjut.",
    },
    {
        step: "4",
        title: "Tindak Lanjut & Pengadaan (Jika Perlu)",
        actor: "Petugas BMN, PPK, & PP",
        desc: "Petugas memeriksa barang. Jika perbaikan selesai langsung, status ditutup (Close). Jika membutuhkan suku cadang/jasa pihak ketiga, Petugas mencentang Butuh Pengadaan → disposisi ke PPK → diteruskan ke PP → pengadaan selesai → Petugas menyelesaikan perbaikan hingga status Close.",
    },
    {
        step: "5",
        title: "Penilaian & Arsip Riwayat",
        actor: "Pelapor",
        desc: "Setelah status Close, pelapor dapat melihat riwayat lengkap disposisi, mencetak bukti pemeliharaan, serta memberikan rating kepuasan layanan pada tab Pemeliharaan Anda.",
    },
];

export default function HandbookSimpelBmn() {
    return (
        <div className="min-h-screen bg-slate-50 text-slate-800 print:bg-white">
            {/* Top Bar */}
            <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
                <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
                    <Link
                        href="/simpel-bmn"
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Kembali ke SIMPEL BMN
                    </Link>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#005baa] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#004b8d] cursor-pointer"
                    >
                        <Printer className="h-4 w-4" />
                        Cetak / Simpan PDF
                    </button>
                </div>
            </header>

            <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
                {/* Hero Banner */}
                <section className="rounded-2xl bg-gradient-to-br from-[#004282] via-[#005baa] to-[#0284c7] p-7 text-white shadow-md sm:p-9 print:border print:border-slate-300 print:bg-white print:text-slate-900 print:shadow-none">
                    <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide print:bg-slate-100 print:text-slate-700">
                        <BookOpen className="h-3.5 w-3.5" />
                        BUKU PANDUAN PENGGUNA (HANDBOOK)
                    </div>
                    <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                        SIMPEL BMN — Sistem Manajemen Pemeliharaan BMN
                    </h1>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100 print:text-slate-600">
                        Panduan resmi pengajuan pemeliharaan barang milik negara &amp; non-BMN, pelacakan tiket, pembatalan pengajuan, pengelolaan daftar barang, serta pencatatan pemeliharaan rutin aset dan kendaraan dinas di Balai Besar POM di Mataram.
                    </p>
                </section>

                {/* 1. Halaman Utama & Menu */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                        <ClipboardList className="h-5 w-5 text-[#005baa]" />
                        1. Halaman Utama &amp; Ringkasan Menu
                    </h2>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                <FilePlus2 className="h-4 w-4 text-rose-600" />
                                Ajukan Pemeliharaan
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                                Formulir pelaporan kerusakan aset (Alat Lab, BMN Non-Alat Lab, maupun Non-BMN). Mendukung pencarian nama, merek, kode barang, filter NUP, scan QR Code, serta unggah bukti foto.
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                <Wrench className="h-4 w-4 text-[#005baa]" />
                                Data Pemeliharaan &amp; Disposisi
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                                Memantau seluruh laporan kerusakan (tab <strong>Semua Pemeliharaan</strong>), tugas tindak lanjut yang masuk ke akun Anda (tab <strong>Disposisi</strong>), dan laporan milik Anda sendiri (tab <strong>Pemeliharaan Anda</strong>).
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                <Car className="h-4 w-4 text-fuchsia-600" />
                                Pemeliharaan Rutin Aset &amp; Mobil
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                                Pencatatan check-in/check-out pemeliharaan berkala untuk aset gedung/genset/peralatan serta kategori khusus <strong>Kendaraan Dinas / Mobil</strong> (kode <code>3020102003</code>).
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                <QrCode className="h-4 w-4 text-teal-600" />
                                Tracking &amp; Daftar Barang BMN
                            </div>
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                                Melacak progres tiket menggunakan kode unik (mis. <code>B2HXT</code>) secara instan serta menelusuri katalog aset BMN berdasarkan nama, merek, kode barang, dan NUP.
                            </p>
                        </div>
                    </div>

                    <HandbookScreenshot
                        filename="01-halaman-utama.png"
                        caption="Gambar 1. Tampilan Halaman Utama SIMPEL BMN (/simpel-bmn)"
                        hint="Ambil screenshot halaman utama /simpel-bmn setelah login."
                    />
                </section>

                {/* 2. Form Pengajuan Pemeliharaan */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                        <FilePlus2 className="h-5 w-5 text-rose-600" />
                        2. Cara Mengajukan Pemeliharaan BMN
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        Pilih kategori barang (Alat Lab, BMN Non-Alat Lab, atau Non-BMN), cari aset berdasarkan <strong>nama, merek, kode barang, atau NUP</strong> (atau tekan tombol <strong>Scan QR Code BMN</strong>), isi keluhan kerusakan, unggah bukti foto kerusakan, lalu klik <strong>Ajukan Pemeliharaan</strong>.
                    </p>
                    <HandbookScreenshot
                        filename="02-form-pengajuan.png"
                        caption="Gambar 2. Form Pengajuan Pemeliharaan BMN (/simpel-bmn/pemeliharaan/form)"
                        hint="Ambil screenshot halaman /simpel-bmn/pemeliharaan/form saat sudah menambahkan minimal 1 barang & foto."
                    />
                </section>

                {/* 3. Alur Pemeliharaan & Disposisi */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                        <ShieldCheck className="h-5 w-5 text-[#005baa]" />
                        3. Alur Pengajuan, Disposisi, hingga Selesai (Close)
                    </h2>
                    <div className="mt-4 space-y-3">
                        {ALUR_PEMELIHARAAN.map((item) => (
                            <div
                                key={item.step}
                                className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4"
                            >
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#005baa] text-sm font-extrabold text-white">
                                    {item.step}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#005baa]">
                                            {item.actor}
                                        </span>
                                    </div>
                                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    <HandbookScreenshot
                        filename="03-data-pemeliharaan.png"
                        caption="Gambar 3. Halaman Data Pemeliharaan, Filter NUP, & Tab Disposisi (/simpel-bmn/pemeliharaan)"
                        hint="Ambil screenshot halaman /simpel-bmn/pemeliharaan yang menampilkan tabel daftar pemeliharaan."
                    />

                    <HandbookScreenshot
                        filename="04-detail-disposisi.png"
                        caption="Gambar 4. Popup Detail Tiket & Riwayat Disposisi Pemeliharaan"
                        hint="Ambil screenshot saat popup Detail Pemeliharaan (atau Modal Disposisi) terbuka."
                    />
                </section>

                {/* 4. Pemeliharaan Rutin Aset & Mobil */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                        <Car className="h-5 w-5 text-fuchsia-600" />
                        4. Pemeliharaan Rutin Aset &amp; Kendaraan Dinas (Mobil)
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        Petugas yang ditugaskan dapat menekan tombol <strong>Pilih Aset</strong> di bagian atas halaman <strong>Pemeliharaan Rutin</strong> untuk memilih aset yang akan dipelihara (termasuk seluruh aset kendaraan dinas berkode <code>3020102003</code>), lalu melakukan check-in, mengisi jenis kegiatan (servis berkala, pengisian bahan bakar, perbaikan, pemanasan rutin, lainnya), unggah bukti foto, dan check-out.
                    </p>
                    <HandbookScreenshot
                        filename="05-pemeliharaan-rutin.png"
                        caption="Gambar 5. Halaman Pemeliharaan Rutin Aset & Kendaraan Dinas (/simpel-bmn/pemeliharaan-rutin)"
                        hint="Ambil screenshot halaman /simpel-bmn/pemeliharaan-rutin (tampilan tombol Pilih Aset & daftar log)."
                    />
                </section>

                {/* 5. Daftar Barang, Pembatalan & Tips */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                        <Search className="h-5 w-5 text-[#005baa]" />
                        5. Daftar Barang BMN &amp; Pembatalan Pengajuan
                    </h2>
                    <HandbookScreenshot
                        filename="06-daftar-barang.png"
                        caption="Gambar 6. Halaman Daftar Barang BMN dengan Filter NUP & Merek (/simpel-bmn/list-barang)"
                        hint="Ambil screenshot halaman /simpel-bmn/list-barang yang menampilkan filter pencarian, NUP, dan merek."
                    />

                    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                <Trash2 className="h-4 w-4 text-rose-600" />
                                Membatalkan / Menghapus Pengajuan Sendiri
                            </h3>
                            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600">
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                    <span>Pelapor dapat membatalkan/menghapus pengajuan <strong>milik sendiri</strong> lewat tombol <strong>Batal</strong> di tab <strong>Pemeliharaan Anda</strong> atau <strong>Semua Pemeliharaan</strong> selama pengajuan masih baru dan <strong>belum ditindaklanjuti oleh KaTU/KaTim</strong>.</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                    <span>Pengajuan milik pegawai lain tidak bisa dihapus oleh pengguna lain (divalidasi di server).</span>
                                </li>
                            </ul>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                Kelengkapan Profil
                            </h3>
                            <p className="mt-2 text-xs leading-relaxed text-slate-600">
                                Pastikan <strong>Tanda Tangan Digital (TTD)</strong> dan <strong>Fungsi</strong> sudah dilengkapi pada menu <strong>Profil</strong> SIMANDALIKA agar dokumen laporan pemeliharaan tercetak lengkap.
                            </p>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
