"use client";

import { usePathname } from "next/navigation";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { isPicByRole, useSiprovalAccess } from "./useSiprovalAccess";
import { availableSiprovalRoles, type SiprovalRole, type SiprovalRoleId } from "./siprovalRoles";
import type { Actor } from "./SidebarSiproval";

/** Aktor sidebar -> ruang kerja di portal (untuk menandai aktor yang sedang aktif di pemilih aktor). */
const ROLE_ID_BY_ACTOR: Record<Actor, SiprovalRoleId> = {
  superadmin: "pic",
  tu: "tu",
  katim: "katim",
  kabalai: "kabalai",
};

export type SiprovalActorState = {
  /** Aktor yang menu-nya ditampilkan untuk halaman ini. */
  resolvedActor: Actor;
  /** Ruang kerja yang bisa dimasuki akun ini (sama dengan pilihan di portal). */
  roles: SiprovalRole[];
  /** true bila akun punya lebih dari satu aktor (mis. PIC yang juga TU). */
  canSwitchActor: boolean;
  currentRoleId: SiprovalRoleId;
  /** Anggota Tim IKSK yang bukan Katim: menu Katim dibatasi (tanpa Realisasi RO & Anggota Tim). */
  isAnggotaOnly: boolean;
  /** Fitur Anggota Tim aktif di server */
  anggotaEnabled: boolean;
};

/**
 * Aktor aktif & daftar aktor yang bisa dipilih, dipakai bersama oleh sidebar dan header.
 * Hanya untuk tampilan & navigasi; otorisasi tetap di route guard layout dan backend (siproval.actor).
 */
export function useSiprovalActor(actor?: Actor): SiprovalActorState {
  const pathname = usePathname();
  const { user } = useSelector((state: RootState) => state.auth);

  // Peran PIC & TU dihitung server dari data bbpo_auth (tanpa daftar nama/email/ID di frontend)
  const { access } = useSiprovalAccess(user?.id);

  const groupJabatanId = user?.employee?.group_jabatan_id;
  const isKabalai = groupJabatanId === 1;
  const isKatimFromTable =
    Array.isArray(user?.katims) && user.katims.length > 0;
  const isRealKatim = groupJabatanId === 3 || isKatimFromTable;
  // Anggota Tim IKSK (diatur PIC) memakai ruang kerja Katim
  const isAnggotaOnly = !isRealKatim && Boolean(access?.is_anggota);
  const isKatim = isRealKatim || isAnggotaOnly;

  const hasFungsiTu =
    !isKatim &&
    !isKabalai &&
    (Number(user?.employee?.fungsi_id) === 1 ||
      (user?.employee?.fungsi?.name || "").toLowerCase().trim() ===
        "tata usaha");

  const hasTuAccess = !isKabalai && (access ? access.is_tu : hasFungsiTu);
  const isPic = access ? access.is_pic : isPicByRole(user);

  let resolvedActor: Actor = actor || "katim";
  if (!actor) {
    if (
      hasTuAccess &&
      (pathname.startsWith("/siproval/tu") ||
        pathname.startsWith("/siproval/budget-mapping"))
    ) {
      resolvedActor = "tu";
    } else if (isPic) {
      if (
        pathname.startsWith("/siproval/monev") ||
        pathname.startsWith("/siproval/show-monev") ||
        pathname.startsWith("/siproval/catatan") ||
        pathname.startsWith("/siproval/arahan-pimpinan") ||
        (pathname.startsWith("/siproval/rhpk") && !pathname.startsWith("/siproval/rhpk/entry-data"))
      ) {
        resolvedActor = "kabalai";
      } else if (
        pathname === "/siproval/katim" ||
        pathname.startsWith("/siproval/katim/anggota") ||
        pathname.startsWith("/siproval/katim/arahan-pimpinan")
      ) {
        resolvedActor = "katim";
      } else {
        resolvedActor = "superadmin";
      }
    } else if (groupJabatanId === 1) {
      resolvedActor = "kabalai";
    } else if (isKatim) {
      resolvedActor = "katim";
    } else if (hasTuAccess) {
      resolvedActor = "tu";
    } else {
      if (pathname.startsWith("/siproval/admin")) {
        resolvedActor = "superadmin";
      } else if (
        pathname.startsWith("/siproval/monev") ||
        pathname.startsWith("/siproval/show-monev") ||
        pathname.startsWith("/siproval/catatan") ||
        pathname.startsWith("/siproval/arahan-pimpinan") ||
        pathname.startsWith("/siproval/rhpk") ||
        pathname.startsWith("/siproval/kabalai")
      ) {
        resolvedActor = "kabalai";
      } else {
        resolvedActor = "katim";
      }
    }
  }

  const roles = availableSiprovalRoles({ isPic, hasTuAccess, isKatim, isKabalai, isAnggotaOnly });

  return {
    resolvedActor,
    roles,
    canSwitchActor: roles.length > 1,
    currentRoleId: ROLE_ID_BY_ACTOR[resolvedActor],
    isAnggotaOnly,
    anggotaEnabled: Boolean(access?.anggota_enabled),
  };
}
