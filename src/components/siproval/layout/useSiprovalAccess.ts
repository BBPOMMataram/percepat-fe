"use client";

import { useEffect, useState } from "react";
import api from "@/utils/api";
import { DEFAULT_BASE_URL } from "../katim/table/constants/tableConstants";

/**
 * Peran PIC & Tata Usaha SIPROVAL yang dihitung server dari data bbpo_auth
 * (role, site_user, employees, katims). Frontend tidak menyimpan daftar nama, email, atau ID pegawai.
 * Dipakai hanya untuk menu & pengalihan halaman; otorisasi tetap ditegakkan backend (middleware siproval.actor).
 */
export type SiprovalAccess = {
  is_pic: boolean;
  is_tu: boolean;
  /** Anggota Tim IKSK (diatur PIC): memakai menu Katim untuk IKSK yang ditugaskan */
  is_anggota: boolean;
  anggota_iksk_ids: number[];
  /** Sakelar fitur Anggota Tim dari server (mati = menu Kelola Anggota disembunyikan) */
  anggota_enabled: boolean;
};

type AccessUser = {
  role?: { level?: string } | null;
  sites?: Array<{ id?: number; name?: string }> | null;
} | null | undefined;

/** Satu permintaan per akun, dipakai bersama oleh layout, sidebar, dan halaman portal. */
const accessRequests = new Map<string, Promise<SiprovalAccess | null>>();

function fetchSiprovalAccess(userId: string): Promise<SiprovalAccess | null> {
  const pending = accessRequests.get(userId);
  if (pending) return pending;

  const request = api
    .get(`${DEFAULT_BASE_URL}/api/siproval/access?user_id=${encodeURIComponent(userId)}`)
    .then((res) => {
      const data = res?.data?.data;
      if (!data) return null;
      return {
        is_pic: Boolean(data.is_pic),
        is_tu: Boolean(data.is_tu),
        is_anggota: Boolean(data.is_anggota),
        anggota_iksk_ids: Array.isArray(data.anggota_iksk_ids)
          ? data.anggota_iksk_ids.map((id: unknown) => Number(id)).filter((id: number) => Number.isFinite(id))
          : [],
        anggota_enabled: Boolean(data.anggota_enabled),
      };
    })
    .catch(() => {
      accessRequests.delete(userId); // gagal: boleh dicoba lagi pada pemuatan berikutnya
      return null;
    });

  accessRequests.set(userId, request);
  return request;
}

/** Perkiraan peran PIC dari role & site akun selama jawaban server belum tersedia. */
export function isPicByRole(user: AccessUser): boolean {
  const level = user?.role?.level;
  if (level === "superadmin") return true;
  return (
    level === "admin" &&
    Array.isArray(user?.sites) &&
    user.sites.some(
      (s) => Number(s?.id) === 3 || Boolean(s?.name?.toLowerCase().includes("siproval")),
    )
  );
}

export function useSiprovalAccess(userId?: string | number | null): {
  access: SiprovalAccess | null;
  loading: boolean;
} {
  const key = userId ? String(userId) : "";
  const [state, setState] = useState<{ key: string; access: SiprovalAccess | null; loading: boolean }>({
    key: "",
    access: null,
    loading: false,
  });

  useEffect(() => {
    if (!key) {
      setState({ key: "", access: null, loading: false });
      return;
    }
    let active = true;
    setState({ key, access: null, loading: true });
    fetchSiprovalAccess(key).then((access) => {
      if (active) setState({ key, access, loading: false });
    });
    return () => {
      active = false;
    };
  }, [key]);

  const isCurrent = state.key === key;
  return {
    access: isCurrent ? state.access : null,
    loading: key !== "" && (!isCurrent || state.loading),
  };
}
