"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { SimanrisAbility, SimanrisMe } from "../types";
import { extractApiErrorMessage, simanrisApi } from "../lib/simanrisApi";

/**
 * Status sesi SIMANRIS:
 * - loading: /me sedang dimuat
 * - ready: profil & izin tersedia
 * - unauthenticated: backend menolak (401) → harus login ulang
 * - forbidden: akun valid tetapi tidak boleh memakai SIMANRIS (mis. bukan pegawai)
 * - error: gangguan koneksi / server
 */
export type SimanrisSessionStatus =
  | "loading"
  | "ready"
  | "unauthenticated"
  | "forbidden"
  | "error";

interface SimanrisActorContextValue {
  me: SimanrisMe | null;
  status: SimanrisSessionStatus;
  errorMessage: string | null;
  /**
   * Cek izin untuk menampilkan menu/tombol. Untuk izin berlingkup fungsi
   * (risk.draft, testing.edit, ...) sertakan functionId. Keputusan final tetap di backend.
   */
  can: (ability: SimanrisAbility, functionId?: number | null) => boolean;
  refresh: () => Promise<void>;
}

const SimanrisActorContext = createContext<SimanrisActorContextValue | null>(null);

function statusFromError(err: unknown): SimanrisSessionStatus {
  const code = (err as { response?: { status?: number } })?.response?.status;
  if (code === 401) return "unauthenticated";
  if (code === 403) return "forbidden";
  return "error";
}

export function SimanrisActorProvider({
  children,
  enabled = true,
}: {
  children: React.ReactNode;
  /**
   * false = jangan panggil /me dulu (mis. sesi portal Auth-BPOM masih dimuat).
   * Mencegah status "unauthenticated" palsu yang memicu redirect ke login.
   */
  enabled?: boolean;
}) {
  const [me, setMe] = useState<SimanrisMe | null>(null);
  const [status, setStatus] = useState<SimanrisSessionStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setStatus("loading");
    setErrorMessage(null);
    try {
      const data = await simanrisApi.getMe();
      setMe(data);
      setStatus(data.is_authenticated ? "ready" : "unauthenticated");
    } catch (err) {
      setMe(null);
      setStatus(statusFromError(err));
      setErrorMessage(extractApiErrorMessage(err, "Gagal memuat profil SIMANRIS."));
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setStatus("loading");
      return;
    }
    void refresh();
  }, [enabled, refresh]);

  const can = useCallback(
    (ability: SimanrisAbility, functionId?: number | null) => {
      if (!me || !me.permissions.includes(ability)) return false;
      const scope = me.function_scopes?.[ability];
      if (!scope) return true; // izin berlaku untuk semua fungsi
      return functionId !== undefined && functionId !== null && scope.includes(functionId);
    },
    [me],
  );

  const value = useMemo(
    () => ({ me, status, errorMessage, can, refresh }),
    [me, status, errorMessage, can, refresh],
  );

  return (
    <SimanrisActorContext.Provider value={value}>{children}</SimanrisActorContext.Provider>
  );
}

export function useSimanrisActor(): SimanrisActorContextValue {
  const ctx = useContext(SimanrisActorContext);
  if (!ctx) {
    throw new Error("useSimanrisActor harus dipakai di dalam <SimanrisActorProvider>.");
  }
  return ctx;
}
