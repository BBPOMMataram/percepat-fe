"use client";

import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter, usePathname } from "next/navigation";
import { RootState, AppDispatch } from "@/redux/store";
import { getUser } from "@/features/authSlice";
import { isPicByRole, useSiprovalAccess } from "./useSiprovalAccess";

/** Halaman Katim (selain Dashboard) yang boleh dibuka Anggota Tim IKSK. Backend tetap membatasi IKSK & kolomnya. */
const ANGGOTA_PATHS = [
  "/siproval/katim/entry-data-rhpk",
  "/siproval/katim/rekap-rhpk",
  "/siproval/katim/arahan-pimpinan",
];

export default function LayoutSiproval({
  children,
}: {
  children: React.ReactNode;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const { user, loading } = useSelector((state: RootState) => state.auth);

  const router = useRouter();
  const pathname = usePathname();
  // Peran PIC & TU dihitung server dari data bbpo_auth (tanpa daftar nama/email/ID di frontend)
  const { access, loading: accessLoading } = useSiprovalAccess(user?.id);

  // Panggil getUser untuk mengecek sesi aktif saat Siproval diakses
  useEffect(() => {
    dispatch(getUser());
  }, [dispatch]);

  // Logika Pengalihan (Route Guard & Otorisasi Aktor)
  useEffect(() => {
    const isPublicPage =
      pathname === "/siproval" ||
      pathname?.startsWith("/siproval/whats-new") ||
      pathname?.startsWith("/whats-new");

    // Jika di halaman publik luar sistem (Landing & What's New), jangan paksa redirect
    if (isPublicPage) {
      return;
    }

    // Jika loading selesai dan user tidak ada, arahkan ke login
    if (loading === false && !user) {
      router.push(`/login?redirectUrl=${pathname}`);
      return;
    }

    if (loading === false && user) {
      // Tunggu jawaban peran dari server agar pengguna TU/PIC tidak sempat dialihkan
      if (accessLoading) {
        return;
      }

      const groupJabatanId = user.employee?.group_jabatan_id;
      const isKabalai = groupJabatanId === 1;
      const isKatimFromTable =
        Array.isArray(user.katims) && user.katims.length > 0;
      const isRealKatim = groupJabatanId === 3 || isKatimFromTable;
      // Anggota Tim IKSK (diatur PIC): ruang kerja Katim dengan menu terbatas
      const isAnggotaOnly = !isRealKatim && Boolean(access?.is_anggota);
      const isKatim = isRealKatim || isAnggotaOnly;

      const hasFungsiTu =
        !isKatim &&
        !isKabalai &&
        (Number(user.employee?.fungsi_id) === 1 ||
          (user.employee?.fungsi?.name || "").toLowerCase().trim() ===
            "tata usaha");

      const hasTuAccess = !isKabalai && (access ? access.is_tu : hasFungsiTu);

      const isSuperadmin = access ? access.is_pic : isPicByRole(user);

      // Di landing portal /siproval dan What's New tetap diizinkan
      if (isPublicPage) {
        return;
      }

      // Rute fitur TU (Dashboard TU, Realisasi RO, Budget Mapping, Laporan Evaluasi)
      // Hanya dapat diakses oleh user yang oleh server dinyatakan memiliki akses Tata Usaha
      const isTuPath =
        pathname.startsWith("/siproval/tu") ||
        pathname.startsWith("/siproval/budget-mapping");

      if (isTuPath && !hasTuAccess) {
        if (isKatim) {
          router.push("/siproval/katim");
        } else if (groupJabatanId === 1) {
          router.push("/siproval/monev");
        } else if (isSuperadmin) {
          router.push("/siproval");
        } else {
          router.push("/unauthorized");
        }
        return;
      }

      // Jika bukan superadmin / PIC Siproval, batasi akses berdasarkan group_jabatan & tabel katims
      if (!isSuperadmin) {
        // Katim (group_jabatan_id == 3 atau terdaftar di tabel katims)
        if (isKatim) {
          const isAllowed = isAnggotaOnly
            ? pathname === "/siproval/katim" ||
              ANGGOTA_PATHS.some((p) => pathname === p || (pathname ?? "").startsWith(`${p}/`)) ||
              (hasTuAccess && isTuPath)
            : pathname.startsWith("/siproval/katim") ||
              pathname.startsWith("/siproval/google-sheets") ||
              (hasTuAccess && isTuPath);
          if (!isAllowed) {
            router.push("/siproval/katim");
          }
        }
        // Kabalai (group_jabatan_id == 1)
        else if (groupJabatanId === 1) {
          const isAllowed =
            pathname.startsWith("/siproval/monev") ||
            pathname.startsWith("/siproval/show-monev") ||
            pathname.startsWith("/siproval/catatan") ||
            pathname.startsWith("/siproval/rhpk") ||
            pathname.startsWith("/siproval/arahan-pimpinan") ||
            pathname.startsWith("/siproval/kabalai") ||
            pathname.startsWith("/siproval/katim/entry-data-rhpk");
          if (!isAllowed) {
            router.push("/siproval/monev");
          }
        }
        // User dengan akses TU
        else if (hasTuAccess) {
          const isAllowed = isTuPath || pathname === "/siproval";
          if (!isAllowed) {
            router.push("/siproval/tu");
          }
        }
        // Staf (4), OS (5), dll yang tidak memiliki akses
        else {
          router.push("/unauthorized");
        }
      }
    }
  }, [user, loading, router, pathname, access, accessLoading]);

  // Tampilkan loading spinner selama proses pengecekan atau jika user kosong
  if (loading || !user) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50">
        <span className="loading loading-spinner loading-lg text-emerald-600"></span>
      </div>
    );
  }

  // Jika user ada (sudah login), render halaman Siproval
  return <div className="min-h-screen font-sans">{children}</div>;
}
