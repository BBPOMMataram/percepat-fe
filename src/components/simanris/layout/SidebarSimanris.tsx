"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileSpreadsheet,
  ShieldAlert,
  ClipboardCheck,
  FileText,
  AlertTriangle,
  FileUp,
  ArrowLeft,
  UserCheck,
  X,
} from "lucide-react";
import type { SimanrisAbility } from "../types";
import { useSimanrisActor } from "../context/SimanrisActorContext";

interface SidebarSimanrisProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export interface SimanrisPageMeta {
  title: string;
  breadcrumb: string[];
  description: string;
}

export function resolveSimanrisPageMeta(
  pathname: string | null,
): SimanrisPageMeta {
  const path = pathname || "/simanris";

  if (
    path.startsWith("/simanris/data-excel") ||
    path.startsWith("/simanris/upload") ||
    path.startsWith("/simanris/import-history")
  ) {
    return {
      title: "Data Excel",
      breadcrumb: ["SIMANRIS", "Data Excel"],
      description:
        "Kelola unggahan dan riwayat file manajemen risiko berdasarkan periode dan tahun.",
    };
  }

  if (
    path.startsWith("/simanris/data-risiko") ||
    path.startsWith("/simanris/risiko")
  ) {
    return {
      title: "Daftar Risiko",
      breadcrumb: ["SIMANRIS", "Daftar Risiko"],
      description:
        "Eksplorasi seluruh data risk register dan tab pendukung dari workbook manajemen risiko BBPOM di Mataram.",
    };
  }

  if (path.startsWith("/simanris/usulan-risiko")) {
    return {
      title: "Usulan Risiko",
      breadcrumb: ["SIMANRIS", "Usulan Risiko"],
      description:
        "Ruang partisipatif seluruh pegawai untuk mengusulkan potensi risiko setiap fungsi beserta penyebabnya.",
    };
  }

  if (path.startsWith("/simanris/usulan-manris")) {
    return {
      title: "Usulan Manris",
      breadcrumb: ["SIMANRIS", "Usulan Manris"],
      description:
        "Laporan inisiasi manajemen risiko per fungsi: jumlah risiko, perubahan, data dukung, dan notulensi.",
    };
  }

  if (path.startsWith("/simanris/entry-pengujian")) {
    return {
      title: "Entry Data Pengujian",
      breadcrumb: ["SIMANRIS", "Entry Data Pengujian"],
      description:
        "Pengisian hasil pengujian aktivitas pengendalian terhadap risiko inheren tinggi.",
    };
  }

  if (path.startsWith("/simanris/survei")) {
    return {
      title: "Survei MR",
      breadcrumb: ["SIMANRIS", "Survei MR"],
      description:
        "Survei Pemahaman & Implementasi Manajemen Risiko — diisi seluruh pegawai secara anonim.",
    };
  }

  if (path.startsWith("/simanris/pengaturan-pic")) {
    return {
      title: "Kelola PIC Manris",
      breadcrumb: ["SIMANRIS", "Kelola PIC Manris"],
      description:
        "Penugasan PIC SIMANRIS (Tim Manris Fungsi) per fungsi dan penunjukan Admin MR.",
    };
  }

  if (path === "/simanris/dashboard") {
    return {
      title: "Dashboard Manajemen Risiko",
      breadcrumb: ["SIMANRIS", "Dashboard Manajemen Risiko"],
      description:
        "Pemantauan perkembangan jumlah risiko, sebaran per fungsi, kategori risiko, dan prioritas risiko tinggi BBPOM di Mataram.",
    };
  }

  return {
    title: "Dashboard Manajemen Risiko",
    breadcrumb: ["SIMANRIS", "Dashboard Manajemen Risiko"],
    description:
      "Pemantauan perkembangan jumlah risiko, sebaran per fungsi, kategori risiko, dan prioritas risiko tinggi BBPOM di Mataram.",
  };
}

interface SimanrisMenuItem {
  href: string;
  label: string;
  sub: string;
  icon: typeof LayoutDashboard;
  exact: boolean;
  /** Menu hanya tampil bila /me memuat izin ini. */
  ability: SimanrisAbility;
}

/** Urutan menu sesuai spesifikasi Fase 6; visibilitas mengikuti izin dari /api/simanris/me. */
const MENU_ITEMS: SimanrisMenuItem[] = [
  {
    href: "/simanris/dashboard",
    label: "Dashboard",
    sub: "Analitik & Pemantauan Risiko",
    icon: LayoutDashboard,
    exact: true,
    ability: "dashboard.view",
  },
  {
    href: "/simanris/data-risiko",
    label: "Daftar Risiko",
    sub: "Risk Register & Semua Tab",
    icon: ShieldAlert,
    exact: false,
    ability: "risk.view",
  },
  {
    href: "/simanris/usulan-risiko",
    label: "Usulan Risiko",
    sub: "Usulkan Potensi Risiko",
    icon: AlertTriangle,
    exact: false,
    ability: "proposal.view",
  },
  {
    href: "/simanris/usulan-manris",
    label: "Usulan Manris",
    sub: "Laporan Inisiasi MR per Fungsi",
    icon: FileUp,
    exact: false,
    ability: "manris.view",
  },
  {
    href: "/simanris/entry-pengujian",
    label: "Entry Data Pengujian",
    sub: "Pengujian Aktivitas Pengendalian",
    icon: ClipboardCheck,
    exact: false,
    ability: "testing.view",
  },
  {
    href: "/simanris/survei",
    label: "Survei MR",
    sub: "Pemahaman Manajemen Risiko",
    icon: FileText,
    exact: false,
    ability: "survey.fill",
  },
  {
    href: "/simanris/data-excel",
    label: "Data Excel",
    sub: "Unggah & Riwayat Workbook",
    icon: FileSpreadsheet,
    exact: false,
    ability: "import.view",
  },
  {
    href: "/simanris/pengaturan-pic",
    label: "Kelola PIC Manris",
    sub: "PIC Fungsi & Admin MR",
    icon: UserCheck,
    exact: false,
    ability: "pic.view",
  },
];

export default function SidebarSimanris({
  mobileOpen = false,
  onCloseMobile,
}: SidebarSimanrisProps) {
  const pathname = usePathname();
  const { can } = useSimanrisActor();
  const visibleItems = MENU_ITEMS.filter((item) => can(item.ability));

  const isItemActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    if (href === "/simanris/data-excel") {
      return (
        pathname === href ||
        pathname?.startsWith(`${href}/`) ||
        pathname?.startsWith("/simanris/upload") ||
        pathname?.startsWith("/simanris/import-history")
      );
    }
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#004281] text-white">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
              <Image
                src="/assets/images/bpom_without_label.webp"
                alt="Logo BBPOM di Mataram"
                width={32}
                height={32}
                className="h-full w-auto object-contain"
                priority
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold tracking-tight text-white leading-tight">
                SIMANRIS
              </h1>
              <p className="text-[11px] text-blue-200 truncate">
                BBPOM di Mataram
              </p>
            </div>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10 lg:hidden"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="px-3 pt-4">
          <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-blue-200/75">
            Manajemen Risiko
          </p>
          <nav className="space-y-1">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onCloseMobile}
                  className={`group flex items-start gap-3 rounded-xl px-3 py-2.5 transition-all ${
                    active
                      ? "bg-white text-[#004281] shadow-sm"
                      : "text-blue-50 hover:bg-white/10"
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      active
                        ? "text-[#005baa]"
                        : "text-blue-200 group-hover:text-white"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold leading-tight">
                      {item.label}
                    </div>
                    <div
                      className={`mt-0.5 text-[11px] leading-tight ${
                        active ? "text-slate-500" : "text-blue-200/80"
                      }`}
                    >
                      {item.sub}
                    </div>
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="border-t border-white/10 p-4 space-y-3">
        <Link
          href="/"
          onClick={onCloseMobile}
          className="flex items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs font-medium text-blue-100 hover:bg-white/10 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Portal Percepat
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 xl:w-72 shadow-xl">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
