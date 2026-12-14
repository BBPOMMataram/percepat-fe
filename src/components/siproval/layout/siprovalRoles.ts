/**
 * Ruang kerja (aktor) SIPROVAL yang bisa dimasuki satu akun. Dipakai bersama oleh portal (/siproval)
 * dan sidebar (pindah aktor tanpa kembali ke portal), sehingga daftar & tujuan halamannya selalu sama.
 * Status peran berasal dari server (useSiprovalAccess) dan data akun bbpo_auth; tidak ada daftar nama di sini.
 * Ini hanya untuk navigasi; otorisasi tetap ditegakkan backend (middleware siproval.actor) dan route guard layout.
 */
export type SiprovalRoleId = "pic" | "tu" | "katim" | "kabalai" | "default";

export type SiprovalRole = {
  id: SiprovalRoleId;
  role: string;
  badge: string;
  url: string;
  icon: string;
  desc: string;
};

export type SiprovalRoleFlags = {
  isPic: boolean;
  hasTuAccess: boolean;
  isKatim: boolean;
  isKabalai: boolean;
  /** Anggota Tim IKSK yang bukan Katim: masuk ruang kerja Katim dengan menu terbatas */
  isAnggotaOnly?: boolean;
};

export function availableSiprovalRoles({ isPic, hasTuAccess, isKatim, isKabalai, isAnggotaOnly = false }: SiprovalRoleFlags): SiprovalRole[] {
  const roles: SiprovalRole[] = [];

  if (isPic) {
    roles.push({
      id: "pic",
      role: "PIC (Pengelola Sistem)",
      badge: "Admin",
      url: "/siproval/admin/entry-data-rhpk",
      icon: "solar:settings-bold",
      desc: "Kelola data RHPK, akses kolom & permission",
    });
  }

  if (hasTuAccess) {
    roles.push({
      id: "tu",
      role: "Bagian Tata Usaha (TU)",
      badge: "Tata Usaha",
      url: "/siproval/tu",
      icon: "solar:pie-chart-2-bold",
      desc: "Realisasi RO & budget mapping",
    });
  }

  if (isKatim) {
    roles.push(
      isAnggotaOnly
        ? {
            id: "katim",
            role: "Anggota Tim IKSK",
            badge: "Anggota",
            url: "/siproval/katim",
            icon: "solar:users-group-rounded-bold",
            desc: "Membantu Katim mengisi capaian IKSK",
          }
        : {
            id: "katim",
            role: "Ketua Tim (Katim)",
            badge: "PIC IKSK",
            url: "/siproval/katim",
            icon: "solar:widget-5-bold",
            desc: "Pengisian capaian IKSK tim",
          },
    );
  }

  if (isKabalai) {
    roles.push({
      id: "kabalai",
      role: "Kepala Balai (Kabalai)",
      badge: "Pimpinan",
      url: "/siproval/catatan",
      icon: "solar:widget-5-bold",
      desc: "Dashboard capaian & rekap RHPK",
    });
  }

  // Belum ada peran terdaftar sama sekali (staf umum)
  if (roles.length === 0) {
    roles.push({
      id: "default",
      role: "Portal SIPROVAL",
      badge: "Pegawai",
      url: "/siproval/katim",
      icon: "solar:login-2-bold",
      desc: "Masuk ke halaman operasional",
    });
  }

  return roles;
}
