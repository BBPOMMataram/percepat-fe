"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@iconify/react";
import ActorSwitcher from "./ActorSwitcher";
import { useSiprovalActor } from "./useSiprovalActor";

export type Actor = "katim" | "kabalai" | "tu" | "superadmin";

export type SiprovalMenuItem = {
  name: string;
  headerTitle?: string;
  description?: string;
  icon: string;
  url: string;
  active: string;
  /** Awalan path lain yang juga termasuk menu ini (mis. sub-halaman dengan alamat berbeda) */
  alsoActive?: string[];
  /** Menu induk (dashboard) yang hanya aktif pada path-nya sendiri, bukan sub-halaman */
  exact?: boolean;
};

export const menus: Record<Actor, SiprovalMenuItem[]> = {
  katim: [
    {
      name: "Dashboard",
      headerTitle: "Dashboard Ketua Tim",
      description: "Monitoring capaian dan realisasi kegiatan tim",
      icon: "solar:widget-5-bold",
      url: "/siproval/katim",
      active: "/siproval/katim",
      exact: true,
    },
    {
      name: "Entry Data RHPK",
      description: "Pengisian angka target dan data capaian kegiatan bulanan tim",
      icon: "solar:pen-new-square-bold",
      url: "/siproval/katim/entry-data-rhpk",
      active: "/siproval/katim/entry-data-rhpk",
    },
    {
      name: "Rekap RHPK",
      description: "Pantau dan kelola target, realisasi, kendala, serta data pendukung RHPK Balai",
      icon: "solar:clipboard-check-bold",
      url: "/siproval/katim/rekap-rhpk",
      active: "/siproval/katim/rekap-rhpk",
    },
    {
      name: "Realisasi RO",
      headerTitle: "Realisasi RO",
      description: "Pemantauan target, realisasi, dan capaian Rincian Output (baca saja)",
      icon: "solar:document-medicine-bold",
      url: "/siproval/katim/realisasi-ro",
      active: "/siproval/katim/realisasi-ro",
    },
    {
      name: "Arahan Pimpinan",
      description: "Daftar arahan dan evaluasi Kepala Balai untuk tim Anda",
      icon: "solar:chat-round-line-bold",
      url: "/siproval/katim/arahan-pimpinan",
      active: "/siproval/katim/arahan-pimpinan",
    },
    {
      name: "Anggota Tim IKSK",
      description: "Daftar staf dan pelaksana yang bertugas pada IKSK Anda",
      icon: "solar:users-group-two-rounded-bold",
      url: "/siproval/katim/anggota",
      active: "/siproval/katim/anggota",
    },
  ],

  kabalai: [
    {
      name: "Dashboard",
      headerTitle: "Catatan Monev & Evaluasi",
      description: "Monitoring, evaluasi, dan review laporan IKSK",
      icon: "solar:widget-5-bold",
      url: "/siproval/catatan",
      active: "/siproval/catatan",
    },
    {
      name: "Monitoring & Evaluasi",
      description: "Rekapitulasi Rencana Hasil Pelaksanaan Kegiatan per tahun",
      icon: "solar:chart-2-bold",
      url: "/siproval/monev",
      active: "/siproval/monev",
      // Daftar tahun -> rekap RHPK per tahun (/siproval/rhpk/2026) & formulir arahan
      alsoActive: ["/siproval/show-monev", "/siproval/rhpk", "/siproval/arahan-pimpinan"],
    },
    {
      name: "RHPK (Read-Only)",
      description: "Peninjauan seluruh lembar kerja IKSK 1 s.d. 28 dalam mode baca terlindungi",
      icon: "solar:folder-with-files-bold",
      url: "/siproval/rhpk/entry-data",
      active: "/siproval/rhpk/entry-data",
      alsoActive: ["/siproval/kabalai/rhpk"],
    },
  ],
  tu: [
    {
      name: "Dashboard TU",
      description: "Pengelolaan anggaran dan pemetaan program kerja",
      icon: "solar:widget-5-bold",
      url: "/siproval/tu",
      active: "/siproval/tu",
      exact: true,
    },
    {
      name: "Realisasi RO",
      description: "Pemantauan target tahunan, bulanan, realisasi, dan capaian Rincian Output",
      icon: "solar:document-medicine-bold",
      url: "/siproval/tu/realisasi-ro",
      active: "/siproval/tu/realisasi-ro",
    },
    {
      name: "Rekap RHPK",
      description: "Pantau dan kelola target, realisasi, kendala, serta data pendukung RHPK Balai",
      icon: "solar:document-text-bold",
      url: "/siproval/tu/rhpk",
      active: "/siproval/tu/rhpk",
    },
    {
      name: "Tabel Konversi NKO",
      description: "Perhitungan dan konversi Nilai Kinerja Organisasi (NKO)",
      icon: "solar:calculator-bold",
      url: "/siproval/tu/konversi-nko",
      active: "/siproval/tu/konversi-nko",
    },
    {
      name: "Budget Mapping",
      description: "Pemetaan alokasi anggaran dan realisasi bulanan",
      icon: "solar:pie-chart-2-bold",
      url: "/siproval/budget-mapping",
      active: "/siproval/budget-mapping",
      exact: true,
    },
    {
      name: "Rekapitulasi Anggaran",
      description: "Ringkasan pagu dan realisasi anggaran per fungsi dan kegiatan",
      icon: "solar:chart-square-bold",
      url: "/siproval/tu/rekapitulasi-anggaran",
      active: "/siproval/tu/rekapitulasi-anggaran",
    },
    {
      name: "Matriks Rekomendasi",
      description: "Pemantauan tindak lanjut rekomendasi evaluasi triwulanan",
      icon: "solar:clipboard-list-bold",
      url: "/siproval/tu/matriks-rekomendasi?quarter=TW2",
      active: "/siproval/tu/matriks-rekomendasi",
    },
    {
      name: "Tabel Efisiensi",
      description: "Monitoring efisiensi penggunaan anggaran berdasarkan capaian output dan realisasi input kegiatan.",
      icon: "solar:chart-2-bold",
      url: "/siproval/tu/tabel-efisiensi",
      active: "/siproval/tu/tabel-efisiensi",
    },
    {
      name: "Eksport Laporan",
      description: "Berita Acara Evaluasi Internal gabungan Volume (Realisasi RO) dan Anggaran (Budget Mapping)",
      icon: "solar:printer-bold",
      url: "/siproval/tu/laporan-evaluasi",
      active: "/siproval/tu/laporan-evaluasi",
    },
  ],
  superadmin: [
    {
      name: "Dashboard",
      headerTitle: "Dashboard PIC",
      description: "Monitoring capaian IKSK, NKO, dan anggaran; buka IKSK ampuan untuk diubah",
      icon: "solar:widget-5-bold",
      url: "/siproval/admin",
      active: "/siproval/admin",
      exact: true,
    },
    {
      name: "Entry Data RHPK",
      headerTitle: "Entry Data RHPK (PIC / Admin)",
      description: "Pengisian angka target dan data capaian kegiatan bulanan seluruh IKSK",
      icon: "solar:pen-new-square-bold",
      url: "/siproval/admin/entry-data-rhpk",
      active: "/siproval/admin/entry-data-rhpk",
    },
    {
      name: "Kelola Akses RHPK",
      description: "Pengaturan hak akses dan penugasan IKSK untuk Ketua Tim",
      icon: "solar:document-medicine-bold",
      url: "/siproval/admin/kelola-akses-rhpk",
      active: "/siproval/admin/kelola-akses-rhpk",
    },
    {
      name: "Otorisasi & Kunci Bulan",
      description: "Manajemen otorisasi dan penguncian periode pengisian bulanan",
      icon: "solar:lock-keyhole-bold",
      url: "/siproval/admin/permission",
      active: "/siproval/admin/permission",
    },
    {
      name: "Kelola User",
      description: "Manajemen akun pengguna dan hak akses aplikasi SIPROVAL",
      icon: "solar:users-group-rounded-bold",
      url: "/siproval/admin/kelola-user",
      active: "/siproval/admin/kelola-user",
    },
    {
      name: "Kelola Anggota",
      description: "Penugasan anggota tim yang membantu Katim mengisi IKSK",
      icon: "solar:user-plus-rounded-bold",
      url: "/siproval/admin/kelola-anggota",
      active: "/siproval/admin/kelola-anggota",
    },
    {
      name: "Kelola IKSK",
      description: "Manajemen daftar Indikator Kinerja Sasaran Kegiatan (IKSK)",
      icon: "solar:list-check-bold",
      url: "/siproval/admin/kelola-iksk",
      active: "/siproval/admin/kelola-iksk",
    },
  ],
};

const additionalRouteMeta: Array<{
  active: string;
  title: string;
  description: string;
}> = [
  {
    active: "/siproval/pic/entry-data-rhpk",
    title: "Entry Data RHPK (PIC / Admin)",
    description: "Pengisian angka target dan data capaian kegiatan bulanan seluruh IKSK",
  },
  {
    active: "/siproval/katim/rhpk",
    title: "Pengisian Data RHPK",
    description: "Pengisian capaian realisasi, target bulanan, kendala, dan tindak lanjut RHPK",
  },
  {
    active: "/siproval/kabalai/rhpk",
    title: "RHPK (Read-Only)",
    description: "Peninjauan seluruh lembar kerja IKSK 1 s.d. 28 dalam mode baca terlindungi",
  },
  {
    active: "/siproval/show-monev",
    title: "Monitoring & Evaluasi",
    description: "Rekapitulasi Rencana Hasil Pelaksanaan Kegiatan per tahun",
  },
  {
    active: "/siproval/arahan-pimpinan",
    title: "Arahan Pimpinan",
    description: "Formulir penambahan arahan dan evaluasi Kepala Balai",
  },
  {
    active: "/siproval/rhpk",
    title: "Rekapitulasi RHPK",
    description: "Data pemantauan dan evaluasi tab RHPK",
  },
  {
    active: "/siproval/tu/budget-mapping",
    title: "Budget Mapping",
    description: "Pemetaan alokasi anggaran dan realisasi bulanan",
  },
  {
    active: "/siproval/rekapitulasi-anggaran",
    title: "Rekapitulasi Anggaran",
    description: "Ringkasan pagu dan realisasi anggaran per fungsi dan kegiatan",
  },
  {
    active: "/siproval/google-sheets",
    title: "Data Realisasi Google Sheet",
    description: "Pengisian dan pelaporan data capaian IKSK",
  },
  {
    active: "/siproval/admin/sinkronisasi-spreadsheet",
    title: "Sinkronisasi Spreadsheet",
    description: "Integrasi dokumen Google Spreadsheet ke sistem SIPROVAL",
  },
  {
    active: "/siproval/admin/sinkronisasi-tab",
    title: "Sinkronisasi Tab",
    description: "Pengelolaan tab dan konfigurasi pembacaan data spreadsheet",
  },
  {
    active: "/siproval/profil",
    title: "Profil Pengguna",
    description: "Informasi akun dan pengaturan profil pengguna",
  },
];

export function resolveSiprovalPageMeta(pathname: string): {
  title: string;
  description: string;
} {
  const cleanPath = (pathname || "").split("?")[0].replace(/\/+$/, "") || "/siproval";

  const allCandidates: Array<{
    active: string;
    title: string;
    description: string;
  }> = [
    ...Object.values(menus)
      .flat()
      .map((item) => ({
        active: item.active.replace(/\/+$/, ""),
        title: item.headerTitle || item.name,
        description:
          item.description ||
          "Sistem Informasi Program dan Evaluasi BBPOM di Mataram",
      })),
    ...additionalRouteMeta,
  ];

  // Urutkan berdasarkan panjang path terpanjang (paling spesifik) agar sub-menu cocok terlebih dahulu
  allCandidates.sort((a, b) => b.active.length - a.active.length);

  const exactMatch = allCandidates.find((c) => cleanPath === c.active);
  if (exactMatch) {
    return { title: exactMatch.title, description: exactMatch.description };
  }

  // Untuk dashboard root per aktor (/siproval/tu/dashboard -> /siproval/tu)
  if (cleanPath === "/siproval/tu/dashboard") {
    const tuDash = menus.tu[0];
    return {
      title: tuDash.headerTitle || tuDash.name,
      description: tuDash.description || "",
    };
  }

  const prefixMatch = allCandidates.find((c) =>
    cleanPath.startsWith(`${c.active}/`),
  );
  if (prefixMatch) {
    return { title: prefixMatch.title, description: prefixMatch.description };
  }

  return {
    title: "Dashboard SIPROVAL",
    description: "Sistem Informasi Program dan Evaluasi BBPOM di Mataram",
  };
}

/**
 * URL menu yang sedang aktif: satu menu saja, yaitu yang awalan path-nya paling panjang (paling spesifik).
 * Mencegah dua menu menyala bersamaan, mis. "Monitoring & Evaluasi" (/siproval/rhpk) tetap menyala saat
 * membuka "RHPK (Read-Only)" (/siproval/rhpk/entry-data).
 */
export function resolveActiveMenuUrl(items: SiprovalMenuItem[], pathname: string | null | undefined): string | null {
  const path = (pathname || "").split("?")[0].replace(/\/+$/, "");
  let best: { url: string; length: number } | null = null;
  for (const item of items) {
    const candidates = [
      { base: item.active, exact: !!item.exact },
      ...(item.alsoActive ?? []).map((base) => ({ base, exact: false })),
    ];
    for (const { base: rawBase, exact } of candidates) {
      const base = rawBase.replace(/\/+$/, "");
      const matches = exact
        ? path === base || path === `${base}/dashboard`
        : path === base || path.startsWith(`${base}/`);
      if (matches && (!best || base.length > best.length)) {
        best = { url: item.url, length: base.length };
      }
    }
  }
  return best?.url ?? null;
}

type Props = {
  actor?: Actor;
};

/** Menu PIC untuk fitur Anggota Tim; disembunyikan selama fitur dimatikan di server. */
const ANGGOTA_MENU_URL = "/siproval/admin/kelola-anggota";

/** Menu Katim yang tidak dibuka untuk Anggota Tim IKSK (backend juga menolaknya). */
const KATIM_ONLY_MENU_URLS = new Set(["/siproval/katim/realisasi-ro", "/siproval/katim/anggota"]);

/** Menu lebih banyak dari ini (mis. aktor TU) ditampilkan lebih rapat agar muat satu layar laptop (zoom 100%) tanpa scroll. */
const COMPACT_MENU_THRESHOLD = 6;
// Layar pendek (mis. laptop dengan skala tampilan Windows 125–150%, tinggi area halaman <= 760px):
// kelas Tailwind `[@media(max-height:760px)]:` di bawah merapatkan sidebar lagi untuk semua aktor.

export default function SidebarSiproval({ actor }: Props) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Akun dengan lebih dari satu aktor (mis. PIC yang juga TU) pindah aktor langsung dari sidebar, tanpa ke portal
  const { resolvedActor, roles: switchableRoles, canSwitchActor, currentRoleId, isAnggotaOnly, anggotaEnabled } =
    useSiprovalActor(actor);

  const actorMenus = (menus[resolvedActor] ?? []).filter(
    (menu) =>
      !(isAnggotaOnly && resolvedActor === "katim" && KATIM_ONLY_MENU_URLS.has(menu.url)) &&
      !(!anggotaEnabled && menu.url === ANGGOTA_MENU_URL),
  );
  const isCompactMenu = actorMenus.length > COMPACT_MENU_THRESHOLD;

  const activeMenuUrl = resolveActiveMenuUrl(actorMenus, pathname);
  // Menu yang baru diklik langsung ditandai aktif selama halaman tujuan dimuat, sehingga sorotan tidak
  // tertinggal di menu sebelumnya; kembali mengikuti alamat halaman begitu navigasi selesai.
  const [pendingMenuUrl, setPendingMenuUrl] = useState<string | null>(null);
  useEffect(() => {
    setPendingMenuUrl(null);
  }, [pathname]);
  const highlightedMenuUrl = pendingMenuUrl ?? activeMenuUrl;

  return (
    <>
      <button
        type="button"
        onClick={() => setSidebarOpen(true)}
        aria-label="Buka menu"
        className="fixed left-4 top-4 z-40 rounded-lg bg-[#014083] p-2 text-white lg:hidden"
      >
        <Icon icon="solar:hamburger-menu-bold" width={24} />
      </button>

      {sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Tutup menu"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      <nav
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 xl:w-72 flex-col bg-[#014083] p-4 sm:p-5 xl:p-6 text-white transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div
          className={`${isCompactMenu ? "mb-4" : "mb-6"} [@media(max-height:760px)]:mb-3 flex items-center gap-3`}
        >
          <Image
            src="/assets/images/bpom_without_label.webp"
            width={40}
            height={40}
            alt="Logo BBPOM"
            className="h-10 w-10 [@media(max-height:760px)]:h-8 [@media(max-height:760px)]:w-8 object-contain"
          />

          <div className="leading-tight">
            <p className="text-lg [@media(max-height:760px)]:text-base font-bold">SI MANDALIKA</p>
            <p className="text-xs uppercase tracking-widest text-white/60">
              SIPROVAL
            </p>
          </div>
        </div>

        <div
          className={`${isCompactMenu ? "mb-4 py-2.5" : "mb-5 py-3"} [@media(max-height:760px)]:mb-3 [@media(max-height:760px)]:py-2 rounded-xl border border-white/10 bg-white/5 px-4`}
        >
          <p className="text-[10px] font-semibold uppercase tracking-widest text-white/50">
            Aktor
          </p>
          <p className="mt-1 [@media(max-height:760px)]:mt-0.5 text-sm [@media(max-height:760px)]:text-[13px] font-semibold">
            {resolvedActor === "kabalai"
              ? "Kepala Balai"
              : resolvedActor === "katim"
                ? isAnggotaOnly
                  ? "Anggota Tim IKSK"
                  : "Ketua Tim (Katim)"
                : resolvedActor === "tu"
                  ? "Bagian Tata Usaha (TU)"
                  : "PIC (Pengelola Sistem)"}
          </p>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-5 pr-1">
          <div>
            <p
              className={`${isCompactMenu ? "mb-2" : "mb-2.5"} [@media(max-height:760px)]:mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-widest text-white/40`}
            >
              Menu Utama
            </p>

            <ul className={`${isCompactMenu ? "space-y-1" : "space-y-1.5"} [@media(max-height:760px)]:space-y-0.5`}>
              {actorMenus.length > 0 ? (
                actorMenus.map((menu) => {
                  const active = menu.url === highlightedMenuUrl;

                  return (
                    <li key={menu.url}>
                      <Link
                        href={menu.url}
                        onClick={(e: React.MouseEvent<HTMLAnchorElement>) => {
                          setSidebarOpen(false);
                          const opensElsewhere = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
                          if (!opensElsewhere && menu.url !== activeMenuUrl) {
                            setPendingMenuUrl(menu.url);
                          }
                        }}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center rounded-xl transition-colors ${
                          isCompactMenu
                            ? "gap-2.5 px-3.5 py-2 [@media(max-height:760px)]:py-1.5"
                            : "gap-3 px-4 py-2.5 [@media(max-height:760px)]:py-2"
                        } ${
                          active
                            ? "bg-white/15 text-white font-semibold"
                            : "text-white/75 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Icon
                          icon={menu.icon}
                          width={isCompactMenu ? 19 : 22}
                          height={isCompactMenu ? 19 : 22}
                          className="shrink-0"
                        />
                        <span className={`${isCompactMenu ? "text-[13px]" : "text-sm"} font-medium`}>
                          {menu.name}
                        </span>
                      </Link>
                    </li>
                  );
                })
              ) : (
                <li className="rounded-xl bg-white/5 px-4 py-3 text-xs text-white/50">
                  Belum ada menu untuk aktor ini.
                </li>
              )}
            </ul>
          </div>

        </div>

        <div
          className={`mt-auto border-t border-white/10 ${isCompactMenu ? "pt-3" : "pt-4"} [@media(max-height:760px)]:pt-2`}
        >
          {canSwitchActor ? (
            <ActorSwitcher
              roles={switchableRoles}
              currentRoleId={currentRoleId}
              compact={isCompactMenu}
              onNavigate={() => setSidebarOpen(false)}
            />
          ) : (
            <Link
              href="/siproval"
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white transition-colors ${
                isCompactMenu
                  ? "gap-2.5 px-3.5 py-2 [@media(max-height:760px)]:py-1.5"
                  : "gap-3 px-4 py-2.5 [@media(max-height:760px)]:py-2"
              }`}
            >
              <Icon icon="solar:arrow-left-bold" width={isCompactMenu ? 18 : 20} height={isCompactMenu ? 18 : 20} />
              <span className={`${isCompactMenu ? "text-[13px]" : "text-sm"} font-medium`}>Portal SIPROVAL</span>
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}
