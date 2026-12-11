"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import {
  AlertTriangle,
  ChevronRight,
  Loader2,
  LogIn,
  Menu,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import HeaderUserArea from "@/components/main/user-area/Header";
import FooterUserArea from "@/components/main/user-area/Footer";
import { getUser } from "@/features/authSlice";
import type { AppDispatch, RootState } from "@/redux/store";
import { setSimanrisActorHeaders } from "../lib/simanrisApi";
import {
  SimanrisActorProvider,
  useSimanrisActor,
} from "../context/SimanrisActorContext";
import { ConfirmProvider } from "../shared/ConfirmDialog";
import SidebarSimanris, { isSimanrisPathAllowed, resolveSimanrisPageMeta } from "./SidebarSimanris";
import { SurveyReminderModal } from "../survey/SurveyReminderModal";

// Font area setelah login. Plus Jakarta Sans sudah dimuat di app/layout.tsx.
const SIMANRIS_FONT_FAMILY =
  '"Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

interface SimanrisShellProps {
  children: React.ReactNode;
}

/**
 * Kerangka halaman internal /simanris/* (semua kecuali landing /simanris).
 * Wajib login: identitas & izin diambil dari GET /api/simanris/me.
 */
/**
 * Alur akses:
 * 1. Tunggu sesi portal (Auth-BPOM /api/me) selesai dimuat.
 * 2. Portal menyatakan belum login → ke /login?redirectUrl=<halaman ini>. Setelah login,
 *    LoginForm mengembalikan pengguna ke halaman SIMANRIS yang tadi dibuka.
 * 3. Sudah login → baru panggil /api/simanris/me. Kegagalan /me TIDAK lagi memicu redirect
 *    ke login (itulah penyebab loop sebelumnya); yang tampil adalah kartu penjelasan.
 */
export default function SimanrisShell({ children }: SimanrisShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { user, loading: authLoading } = useSelector(
    (state: RootState) => state.auth,
  );
  const [portalChecked, setPortalChecked] = useState(false);
  const [actorHeadersReady, setActorHeadersReady] = useState(false);

  useEffect(() => {
    if (user) {
      setPortalChecked(true);
      return;
    }
    void dispatch(getUser()).finally(() => setPortalChecked(true));
    // Sengaja hanya sekali saat halaman SIMANRIS dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Header X-Actor-* hanya dibaca backend dalam mode pengembangan lokal
  // (identitas produksi selalu dari cookie JWT). Dipasang sebelum /me dipanggil.
  useEffect(() => {
    if (!user) return;
    setSimanrisActorHeaders({
      id: user.id ?? null,
      name: user.name ?? null,
      email: user.email ?? null,
    });
    setActorHeadersReady(true);
  }, [user]);

  const loginHref = `/login?redirectUrl=${encodeURIComponent(pathname || "/simanris/dashboard")}`;
  const notLoggedIn = portalChecked && !authLoading && !user;

  useEffect(() => {
    if (notLoggedIn) {
      router.replace(loginHref);
    }
  }, [notLoggedIn, router, loginHref]);

  return (
    <SimanrisActorProvider enabled={Boolean(user) && actorHeadersReady}>
      <ConfirmProvider>
        <SimanrisShellInner loginHref={loginHref}>{children}</SimanrisShellInner>
      </ConfirmProvider>
    </SimanrisActorProvider>
  );
}

function SimanrisShellInner({
  children,
  loginHref,
}: SimanrisShellProps & { loginHref: string }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const { user } = useSelector((state: RootState) => state.auth);
  const { me, status, errorMessage, refresh } = useSimanrisActor();

  const pageMeta = resolveSimanrisPageMeta(pathname);

  const userDisplayName = me?.name || user?.name || user?.email || null;

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900"
      style={{ fontFamily: SIMANRIS_FONT_FAMILY }}
    >
      <SidebarSimanris
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="min-h-screen min-w-0 lg:ml-64 xl:ml-72 flex flex-col">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200/80 px-3.5 sm:px-5 lg:px-6 py-3 shadow-2xs">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="mt-0.5 inline-flex lg:hidden items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-xs hover:bg-slate-100"
                aria-label="Buka navigasi SIMANRIS"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <nav
                  aria-label="Breadcrumb"
                  className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-slate-500"
                >
                  {pageMeta.breadcrumb.map((crumb, idx) => (
                    <span
                      key={crumb}
                      className="inline-flex items-center gap-1"
                    >
                      {idx > 0 && (
                        <ChevronRight className="h-3 w-3 text-slate-400" />
                      )}
                      <span
                        className={
                          idx === pageMeta.breadcrumb.length - 1
                            ? "font-semibold text-[#005baa]"
                            : "text-slate-500"
                        }
                      >
                        {crumb}
                      </span>
                    </span>
                  ))}
                </nav>
                <h1 className="mt-0.5 text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                  {pageMeta.title}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 shrink-0">
              {status === "ready" && me && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/80 px-3 py-1.5 text-xs text-[#004281]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#005baa]" />
                  <span className="font-semibold">{roleLabel(me)}</span>
                  {/* Pimpinan (Kabalai/Katu) tidak terikat fungsi: jangan tampilkan fungsi dari data pegawai. */}
                  {me.simanris_function_name && !me.is_pimpinan && (
                    <span className="text-slate-500">· {me.simanris_function_name}</span>
                  )}
                </div>
              )}

              {user && (
                <div className="min-w-0 max-w-xs">
                  <HeaderUserArea
                    user={user}
                    callName={
                      userDisplayName
                        ? userDisplayName.split(" ")[0]
                        : "Pengguna"
                    }
                  />
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 px-3.5 sm:px-5 lg:px-6 py-4">
          {status === "ready" ? (
            isSimanrisPathAllowed(me, pathname) ? children : <MenuNotAvailable />
          ) : (
            <SessionGate
              status={status}
              message={errorMessage}
              loginHref={loginHref}
              hasPortalUser={Boolean(user)}
              onRetry={() => void refresh()}
            />
          )}
        </main>

        <div className="px-3.5 sm:px-5 lg:px-6 pb-4">
          <FooterUserArea />
        </div>
      </div>

      {/* Pengingat survei MR: muncul sekali per sesi bila periode berjalan belum diisi. */}
      <SurveyReminderModal />
    </div>
  );
}

function roleLabel(me: NonNullable<ReturnType<typeof useSimanrisActor>["me"]>): string {
  if (me.is_superadmin) return "Superadmin";
  // PIC SIMANRIS ditunjuk lewat Kelola User (tercatat sebagai Admin MR).
  if (me.is_admin_mr) return "PIC SIMANRIS";
  if (me.is_pimpinan) return "Pimpinan";
  if (me.is_katim) return "Ketua Tim";
  if (me.is_tim_manris) return "Tim Manris";
  return "Staf";
}

/** Halaman yang tidak termasuk menu aktor (mis. dibuka lewat URL langsung). */
function MenuNotAvailable() {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
      <p className="text-sm font-semibold text-slate-800">Halaman ini tidak tersedia untuk peran Anda.</p>
      <Link
        href="/simanris/dashboard"
        className="mt-4 inline-flex rounded-xl bg-[#005baa] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004281]"
      >
        Ke Dashboard
      </Link>
    </div>
  );
}

function SessionGate({
  status,
  message,
  loginHref,
  hasPortalUser,
  onRetry,
}: {
  status: ReturnType<typeof useSimanrisActor>["status"];
  message: string | null;
  loginHref: string;
  hasPortalUser: boolean;
  onRetry: () => void;
}) {
  if (status === "loading" || (status === "unauthenticated" && !hasPortalUser)) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="h-6 w-6 animate-spin text-[#005baa]" />
        <p className="text-sm">Memeriksa sesi Auth-BPOM...</p>
      </div>
    );
  }

  const title =
    status === "forbidden"
      ? "Akses SIMANRIS tidak tersedia untuk akun ini"
      : status === "unauthenticated"
        ? "Sesi login Anda belum dikenali server SIMANRIS"
        : "Tidak dapat terhubung ke server SIMANRIS";
  const hint =
    status === "unauthenticated"
      ? "Anda sudah login di portal, tetapi server SIMANRIS tidak dapat memverifikasi token. Coba lagi; bila tetap gagal, minta admin memastikan JWT_SECRET server SIMANRIS sama dengan Auth-BPOM."
      : null;

  return (
    <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
      <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" />
      <h2 className="mt-3 text-base font-bold text-slate-900">{title}</h2>
      {message && <p className="mt-2 text-sm text-slate-600">{message}</p>}
      {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {status !== "forbidden" && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Coba lagi
          </button>
        )}
        <Link
          href={loginHref}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#005baa] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#004281]"
        >
          <LogIn className="h-3.5 w-3.5" />
          Login ulang
        </Link>
      </div>
    </div>
  );
}
