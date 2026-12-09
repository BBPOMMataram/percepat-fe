"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileSpreadsheet,
  ClipboardCheck,
  FileText,
  AlertTriangle,
  FileUp,
  ArrowLeft,
  User,
  Clock,
  CheckCircle2,
  X,
} from "lucide-react";
import type { SimanrisAbility, SimanrisMe } from "../types";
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
      title: "PIC Fungsi & Admin MR",
      breadcrumb: ["SIMANRIS", "Manajemen User & Tim", "PIC Fungsi & Admin MR"],
      description:
        "Penugasan PIC per fungsi (hak tinjau & edit lama) dan penunjukan Admin MR / PIC SIMANRIS.",
    };
  }

  if (path.startsWith("/simanris/kelola-user")) {
    return {
      title: "Kelola User",
      breadcrumb: ["SIMANRIS", "Manajemen User & Tim", "Kelola User"],
      description: "Pegawai, Tim Manris, dan Katim per IKSK.",
    };
  }

  if (path.startsWith("/simanris/kelola-tim-manris")) {
    return {
      title: "Kelola Tim Manris",
      breadcrumb: ["SIMANRIS", "Manajemen User & Tim", "Kelola Tim Manris"],
      description: "Nama tim, Katim, anggota, dan fungsi Tim Manris.",
    };
  }

  if (path.startsWith("/simanris/kelola-katim")) {
    return {
      title: "Kelola Katim",
      breadcrumb: ["SIMANRIS", "Manajemen User & Tim", "Kelola Katim"],
      description: "Fungsi penaung dan Katim utama setiap IKSK.",
    };
  }

  if (path.startsWith("/simanris/kelola-tanggal-pengisian")) {
    return {
      title: "Kelola Tanggal Pengisian",
      breadcrumb: ["SIMANRIS", "Pengaturan Pengisian", "Kelola Tanggal Pengisian"],
      description: "Jadwal pengisian Survei MR, Usulan Risiko, dan Usulan Manris (WITA).",
    };
  }

  if (path.startsWith("/simanris/daftar-entry-pengujian")) {
    return {
      title: "Daftar Entry Data Pengujian",
      breadcrumb: ["SIMANRIS", "Data Manajemen Risiko", "Daftar Entry Data Pengujian"],
      description: "Monitoring progres pengujian aktivitas pengendalian per periode dan fungsi.",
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
  icon: typeof LayoutDashboard;
  exact: boolean;
  /** Pengaman tambahan: menu juga harus diizinkan backend (/me). */
  ability: SimanrisAbility;
}

/** Aktor SIMANRIS (master prompt): satu pegawai bisa punya lebih dari satu peran kecuali PIC. */
export type SimanrisActorRole = "pic" | "kabalai" | "katim" | "tim_manris" | "staf";

export function resolveActorRoles(me: SimanrisMe | null): SimanrisActorRole[] {
  if (!me) return [];
  if (me.is_admin_mr || me.is_superadmin) return ["pic"];
  const roles: SimanrisActorRole[] = [];
  if (me.is_pimpinan) roles.push("kabalai");
  if (me.is_katim) roles.push("katim");
  if (me.is_tim_manris || me.is_simanris_pic) roles.push("tim_manris");
  if (roles.length === 0) roles.push("staf");
  return roles;
}

const M = {
  dashboard: { href: "/simanris/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true, ability: "dashboard.view" },
  survei: { href: "/simanris/survei", label: "Survei MR", icon: FileText, exact: false, ability: "survey.fill" },
  usulanRisiko: { href: "/simanris/usulan-risiko", label: "Usulan Risiko", icon: AlertTriangle, exact: false, ability: "proposal.create" },
  daftarUsulanRisiko: { href: "/simanris/usulan-risiko", label: "Daftar Usulan Risiko", icon: AlertTriangle, exact: false, ability: "proposal.view" },
  usulanManris: { href: "/simanris/usulan-manris", label: "Usulan Manris", icon: FileUp, exact: false, ability: "manris.create" },
  entryPengujian: { href: "/simanris/entry-pengujian", label: "Entry Data Pengujian", icon: ClipboardCheck, exact: false, ability: "testing.entry" },
  kelolaUser: { href: "/simanris/kelola-user", label: "Kelola User", icon: User, exact: false, ability: "user.manage" },
  kelolaTanggal: { href: "/simanris/kelola-tanggal-pengisian", label: "Kelola Tanggal Pengisian", icon: Clock, exact: false, ability: "submission_period.manage" },
  uploadExcel: { href: "/simanris/data-excel", label: "Upload Excel", icon: FileSpreadsheet, exact: false, ability: "import.manage" },
  daftarEntryPengujian: { href: "/simanris/daftar-entry-pengujian", label: "Daftar Entry Data Pengujian", icon: CheckCircle2, exact: false, ability: "testing.monitor" },
} satisfies Record<string, SimanrisMenuItem>;

/** Menu per aktor sesuai master prompt (Dashboard & Survei wajib untuk semua). */
const MENU_BY_ROLE: Record<SimanrisActorRole, SimanrisMenuItem[]> = {
  pic: [M.dashboard, M.survei, M.kelolaUser, M.kelolaTanggal, M.daftarUsulanRisiko, M.uploadExcel, M.daftarEntryPengujian],
  kabalai: [M.dashboard, M.survei],
  katim: [M.dashboard, M.survei, M.usulanManris, M.daftarUsulanRisiko],
  tim_manris: [M.dashboard, M.survei, M.entryPengujian, M.usulanRisiko],
  staf: [M.dashboard, M.survei, M.usulanRisiko],
};

function buildMenu(roles: SimanrisActorRole[]): SimanrisMenuItem[] {
  const seen = new Set<string>();
  const items: SimanrisMenuItem[] = [];
  for (const role of roles) {
    for (const item of MENU_BY_ROLE[role]) {
      if (seen.has(item.href)) continue;
      seen.add(item.href);
      items.push(item);
    }
  }
  return items;
}

export default function SidebarSimanris({
  mobileOpen = false,
  onCloseMobile,
}: SidebarSimanrisProps) {
  const pathname = usePathname();
  const { can, me } = useSimanrisActor();
  const menuItems = buildMenu(resolveActorRoles(me)).filter((item) => can(item.ability));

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
    if (href === "/simanris/kelola-user") {
      return pathname === href || pathname?.startsWith("/simanris/kelola-tim-manris") || pathname?.startsWith("/simanris/kelola-katim");
    }
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-[#004281] text-white">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-5">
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

        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  active ? "bg-white text-[#004281] shadow-sm" : "text-blue-50 hover:bg-white/10"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#005baa]" : "text-blue-200"}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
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
