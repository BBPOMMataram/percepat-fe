"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  motion,
  useScroll,
  useTransform,
  AnimatePresence,
} from "framer-motion";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch } from "@/redux/store";
import { getUser, logout } from "@/features/authSlice";
import { showAlert } from "@/features/alertSlice";
import { Icon } from "@iconify/react";
import { RootState } from "@/redux/store";
import SiprovalDocumentHub from "./SiprovalDocumentHub";
import { isPicByRole, useSiprovalAccess } from "./layout/useSiprovalAccess";
import {
  SIPROVAL_EASE,
  SiprovalFadeUp,
  SiprovalLineDraw,
  SiprovalNavLink,
  SiprovalPillButton,
  SiprovalWordScrub,
} from "./SiprovalMotion";

const plusJakartaSans = {
  className: "font-['Plus_Jakarta_Sans',sans-serif]",
};

const HANDBOOK_URL = "/buku_handbook_siproval.pdf";
const HANDBOOK_FILE_NAME = "buku_handbook_siproval.pdf";
const WHATS_NEW_URL = "/siproval/whats-new";

/** Sama dengan breakpoint `lg` Tailwind: mulai ukuran ini menu header tampil penuh, di bawahnya lewat tombol menu. */
const DESKTOP_NAV_MEDIA_QUERY = "(min-width: 1024px)";

const MOBILE_MENU_ITEM_CLASS =
  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#005baa] transition-colors";

interface AvailableRole {
  id: string;
  role: string;
  badge: string;
  url: string;
  icon: string;
  desc: string;
}

export default function Siproval() {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    dispatch(getUser());
  }, [dispatch]);
  const [scrolled, setScrolled] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await dispatch(logout()).unwrap();
      dispatch(
        showAlert({
          type: "success",
          message: "Anda telah berhasil keluar dari akun SIPROVAL.",
          description: "Sesi telah diakhiri. Silakan login kembali jika diperlukan.",
        })
      );
    } catch {
      // jika ada error, tetap redirect ke login
    } finally {
      window.location.href = "/login?redirectUrl=/siproval";
    }
  };

  // Dropdown "Masuk ke Sistem" di header untuk pengguna multi-peran
  const [headerDropdownOpen, setHeaderDropdownOpen] = useState(false);
  const headerDropdownRef = useRef<HTMLDivElement>(null);

  // Menu header untuk HP/tablet (di bawah ukuran lg)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const headerSolid = scrolled || mobileMenuOpen;
  const closeMobileMenu = () => setMobileMenuOpen(false);

  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  // Scroll-Linked Hero Parallax
  const watermarkY = useTransform(heroScroll, [0, 1], ["0%", "38%"]);
  const watermarkOpacity = useTransform(heroScroll, [0, 0.85], [1, 0]);
  const ingesY = useTransform(heroScroll, [0, 1], ["0%", "14%"]);
  const heroTextY = useTransform(heroScroll, [0, 1], ["0%", "20%"]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 32);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        headerDropdownRef.current &&
        !headerDropdownRef.current.contains(event.target as Node)
      ) {
        setHeaderDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const desktopQuery = window.matchMedia(DESKTOP_NAV_MEDIA_QUERY);
    const close = () => setMobileMenuOpen(false);
    const onPointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) close();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    desktopQuery.addEventListener("change", onViewportChange);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      desktopQuery.removeEventListener("change", onViewportChange);
    };
  }, [mobileMenuOpen]);

  // Peran PIC & TU dihitung server dari data bbpo_auth (tanpa daftar nama/email/ID di frontend)
  const { access } = useSiprovalAccess(user?.id);

  const groupJabatanId = user?.employee?.group_jabatan_id;
  const isKabalai = groupJabatanId === 1;
  const isKatimFromTable =
    Array.isArray(user?.katims) && user.katims.length > 0;
  const isKatim = groupJabatanId === 3 || isKatimFromTable;

  const hasFungsiTu =
    !isKatim &&
    !isKabalai &&
    (Number(user?.employee?.fungsi_id) === 1 ||
      (user?.employee?.fungsi?.name || "").toLowerCase().trim() ===
        "tata usaha");

  const hasTuAccess = !isKabalai && (access ? access.is_tu : hasFungsiTu);

  const isPicAdmin = access ? access.is_pic : isPicByRole(user);

  // Nama sapaan singkat dan peran aktif
  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : "";
  const shortRole = isPicAdmin
    ? "PIC"
    : groupJabatanId === 1
      ? "Kabalai"
      : hasTuAccess
        ? "Tata Usaha"
        : isKatim
          ? "Katim"
          : "Pegawai";

  // Hitung daftar ruang kerja yang dapat diakses oleh user ini
  const getAvailableRoles = (): AvailableRole[] => {
    if (!user) return [];

    const roles: AvailableRole[] = [];

    // Jika PIC / Admin Siproval
    if (isPicAdmin) {
      roles.push({
        id: "pic",
        role: "PIC (Pengelola Sistem)",
        badge: "Admin",
        url: "/siproval/admin/entry-data-rhpk",
        icon: "solar:settings-bold",
        desc: "Kelola data RHPK, akses kolom & permission",
      });
    }

    // Jika memiliki akses TU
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

    // Jika memiliki peran Katim
    if (isKatim) {
      roles.push({
        id: "katim",
        role: "Ketua Tim (Katim)",
        badge: "PIC IKSK",
        url: "/siproval/katim",
        icon: "solar:widget-5-bold",
        desc: "Pengisian capaian IKSK tim",
      });
    }

    // Jika Kepala Balai
    if (groupJabatanId === 1) {
      roles.push({
        id: "kabalai",
        role: "Kepala Balai (Kabalai)",
        badge: "Pimpinan",
        url: "/siproval/catatan",
        icon: "solar:widget-5-bold",
        desc: "Dashboard capaian & rekap RHPK",
      });
    }

    // Jika belum ada role terdaftar sama sekali (staf umum)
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
  };

  const availableRoles = getAvailableRoles();
  const hasMultipleRoles = availableRoles.length > 1;
  const singleRoleUrl = availableRoles[0]?.url || "/siproval/katim";

  const mobileMenuToggle = (
    <button
      type="button"
      onClick={() => setMobileMenuOpen((open) => !open)}
      aria-expanded={mobileMenuOpen}
      aria-controls="siproval-mobile-menu"
      aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
      className={`lg:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
        headerSolid
          ? "border-slate-200 bg-white text-[#001d3d] hover:bg-slate-100"
          : "border-white/30 bg-white/10 text-white hover:bg-white/20 backdrop-blur-xs"
      }`}
    >
      <Icon
        icon={mobileMenuOpen ? "solar:close-circle-linear" : "solar:hamburger-menu-linear"}
        width={20}
      />
    </button>
  );

  return (
    <div
      className={`${plusJakartaSans.className} min-h-screen w-full bg-white text-[#001d3d] flex flex-col justify-between overflow-x-hidden antialiased selection:bg-[#005baa] selection:text-white`}
    >
      {/* Animated Top Header */}
      <motion.header
        ref={headerRef}
        initial={{ y: "-100%", opacity: 0 }}
        animate={{ y: "0%", opacity: 1 }}
        transition={{ duration: 0.85, ease: SIPROVAL_EASE }}
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 px-4 sm:px-6 lg:px-10 xl:px-16 ${
          headerSolid
            ? "py-2.5 sm:py-3 lg:py-3.5 bg-white/95 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_8px_30px_rgba(0,29,61,0.06)]"
            : "py-3.5 sm:py-5 xl:py-6 bg-transparent"
        }`}
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <Link href="/siproval" className="flex items-center gap-2.5 sm:gap-3 group shrink-0">
            <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-white p-1 flex items-center justify-center shadow-2xs transition-transform duration-300 group-hover:scale-105">
              <Image
                src="/assets/images/bpom.webp"
                alt="Logo BBPOM"
                width={36}
                height={36}
                priority
                className="h-full w-full object-contain"
              />
            </div>
            <span
              className={`max-[379px]:hidden text-sm font-bold tracking-tight transition-colors ${
                headerSolid ? "text-[#001d3d]" : "text-white"
              }`}
            >
              SIPROVAL
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-5 xl:gap-7">
            <SiprovalNavLink
              href="#beranda"
              label="Beranda"
              className={`text-sm font-medium ${
                headerSolid
                  ? "text-slate-700 hover:text-[#003d73]"
                  : "text-white/90 hover:text-white"
              }`}
            />
            <SiprovalPillButton
              href={HANDBOOK_URL}
              download={HANDBOOK_FILE_NAME}
              external={true}
              label="Unduh Buku Panduan"
              arrowDirection="download"
              className={`text-sm font-semibold px-4 py-1.5 border ${
                headerSolid
                  ? "bg-blue-50 border-blue-100 text-[#005baa] hover:bg-blue-100"
                  : "bg-white/10 border-white/25 text-white hover:bg-white/20 backdrop-blur-xs"
              }`}
            />
            <Link
              href={WHATS_NEW_URL}
              className={`group inline-flex items-center gap-1.5 text-sm font-semibold transition-all duration-300 ${
                headerSolid
                  ? "text-[#005baa] hover:text-[#003d73]"
                  : "text-white hover:text-blue-100"
              }`}
            >
              <span>What&apos;s New</span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide uppercase transition-colors shadow-2xs ${
                  headerSolid
                    ? "bg-blue-100 text-[#005baa] group-hover:bg-[#005baa] group-hover:text-white"
                    : "bg-white/20 text-white backdrop-blur-xs group-hover:bg-white group-hover:text-[#005baa]"
                }`}
              >
                V.2
              </span>
            </Link>
          </nav>

          {user ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden xl:flex items-center gap-2">
                <span
                  className={`text-xs font-semibold transition-colors ${
                    headerSolid ? "text-[#001d3d]" : "text-white"
                  }`}
                >
                  Hai, {firstName}
                </span>
                <span
                  className={`text-[11px] font-bold px-3 py-1 rounded-full transition-colors ${
                    headerSolid
                      ? "bg-[#005baa]/10 text-[#005baa]"
                      : "bg-white/20 text-white backdrop-blur-xs"
                  }`}
                >
                  {shortRole}
                </span>
              </div>

              {/* Header Button: Jika Single Role -> Link Langsung, Jika Multi-Role -> Hover/Click Dropdown */}
              {hasMultipleRoles ? (
                <div
                  ref={headerDropdownRef}
                  className="relative"
                  onMouseEnter={() => setHeaderDropdownOpen(true)}
                  onMouseLeave={() => setHeaderDropdownOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setHeaderDropdownOpen((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 sm:px-4 py-2 rounded-full shadow-sm transition-all duration-200 ${
                      headerSolid
                        ? "bg-[#003d73] text-white hover:bg-[#00284d]"
                        : "bg-white text-[#001d3d] hover:bg-slate-100"
                    }`}
                  >
                    <span>Masuk ke Sistem</span>
                    <Icon
                      icon="solar:alt-arrow-down-linear"
                      width={14}
                      className={`transition-transform duration-200 ${
                        headerDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {headerDropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.95 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                        className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-white p-2 shadow-2xl border border-slate-200/90 z-50 text-slate-800"
                      >
                        <div className="px-3 py-2 border-b border-slate-100">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Pilih Ruang Kerja
                          </p>
                          <p className="text-xs text-slate-500">
                            Akses peran yang tersedia untuk Anda
                          </p>
                        </div>
                        <div className="py-1 space-y-1">
                          {availableRoles.map((roleItem) => (
                            <Link
                              key={roleItem.id}
                              href={roleItem.url}
                              onClick={() => setHeaderDropdownOpen(false)}
                              className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-blue-50/80 transition-colors group"
                            >
                              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#005baa] group-hover:bg-[#005baa] group-hover:text-white transition-colors">
                                <Icon icon={roleItem.icon} width={18} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between">
                                  <p className="text-xs font-bold text-slate-800 group-hover:text-[#005baa] truncate">
                                    {roleItem.role}
                                  </p>
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                    {roleItem.badge}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {roleItem.desc}
                                </p>
                              </div>
                            </Link>
                          ))}
                        </div>
                        <div className="pt-1 mt-1 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={handleLogout}
                            disabled={isLoggingOut}
                            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-100 text-red-600">
                              <Icon icon="solar:logout-2-bold" width={16} />
                            </div>
                            <div className="text-left">
                              <p className="text-xs font-bold">Keluar Akun</p>
                              <p className="text-[11px] text-slate-400">Akhiri sesi login SIPROVAL</p>
                            </div>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <SiprovalPillButton
                  href={singleRoleUrl}
                  useNextLink={true}
                  label="Masuk ke Sistem"
                  className={`text-xs font-semibold px-3.5 sm:px-4 py-2 ${
                    headerSolid
                      ? "bg-[#003d73] text-white"
                      : "bg-white text-[#001d3d]"
                  }`}
                />
              )}

              {/* Tombol Logout Header */}
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                title="Keluar dari akun SIPROVAL"
                className={`hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-full border transition-all duration-200 ${
                  headerSolid
                    ? "border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:border-red-300"
                    : "border-white/30 bg-white/10 text-white hover:bg-red-600 hover:border-red-600 hover:text-white backdrop-blur-xs"
                }`}
              >
                <Icon icon="solar:logout-2-bold" width={15} />
                <span>Keluar</span>
              </button>

              {mobileMenuToggle}
            </div>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3">
              <SiprovalPillButton
                href="/login?redirectUrl=/siproval"
                useNextLink={true}
                label="Masuk"
                className={`text-xs font-semibold px-3.5 sm:px-4 py-2 ${
                  headerSolid ? "bg-[#003d73] text-white" : "bg-white text-[#001d3d]"
                }`}
              />
              {mobileMenuToggle}
            </div>
          )}
        </div>

        {/* Menu HP/tablet: semua tautan header + Keluar */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.nav
              id="siproval-mobile-menu"
              aria-label="Menu SIPROVAL"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="lg:hidden max-w-6xl mx-auto mt-3 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xl text-slate-800"
            >
              {user && (
                <div className="flex items-center justify-between gap-3 px-3 py-2.5 mb-1 border-b border-slate-100">
                  <span className="text-sm font-semibold text-[#001d3d] truncate">
                    Hai, {firstName}
                  </span>
                  <span className="shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#005baa]/10 text-[#005baa]">
                    {shortRole}
                  </span>
                </div>
              )}
              <a href="#beranda" onClick={closeMobileMenu} className={MOBILE_MENU_ITEM_CLASS}>
                <Icon icon="solar:home-2-linear" width={18} />
                <span>Beranda</span>
              </a>
              <a
                href={HANDBOOK_URL}
                download={HANDBOOK_FILE_NAME}
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeMobileMenu}
                className={MOBILE_MENU_ITEM_CLASS}
              >
                <Icon icon="solar:download-minimalistic-linear" width={18} />
                <span>Unduh Buku Panduan</span>
              </a>
              <Link href={WHATS_NEW_URL} onClick={closeMobileMenu} className={MOBILE_MENU_ITEM_CLASS}>
                <Icon icon="solar:stars-linear" width={18} />
                <span>What&apos;s New</span>
                <span className="ml-auto text-[10px] font-extrabold tracking-wide uppercase px-2 py-0.5 rounded-full bg-blue-100 text-[#005baa]">
                  V.2
                </span>
              </Link>
              {user && (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="mt-1 w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border-t border-slate-100 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Icon icon="solar:logout-2-bold" width={18} />
                  <span>Keluar</span>
                </button>
              )}
            </motion.nav>
          )}
        </AnimatePresence>
      </motion.header>

      {/* =====================================================================
          SECTION 1: FULL WELCOME HERO
      ====================================================================== */}
      <section
        id="beranda"
        ref={heroRef}
        className="relative min-h-[100svh] w-full flex items-center pt-20 sm:pt-24 xl:pt-28 pb-8 sm:pb-10 lg:pb-8 px-5 sm:px-10 lg:px-16 overflow-hidden"
      >
        {/* Smooth Vertical Gradient (BBPOM Navy -> Blue -> White) */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.1, ease: SIPROVAL_EASE }}
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#001226_0%,#00254d_24%,#003d73_46%,#005baa_64%,#5ca0db_82%,#ffffff_100%)]"
        />

        {/* Parallax Watermark Wordmark */}
        <motion.div
          aria-hidden="true"
          style={{ y: watermarkY, opacity: watermarkOpacity }}
          className="pointer-events-none select-none absolute left-1/2 top-[13vh] -translate-x-1/2 w-full text-center overflow-hidden"
        >
          <motion.span
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.2, ease: SIPROVAL_EASE }}
            className="block text-[16vw] font-extrabold uppercase tracking-[-0.04em] leading-none text-white/[0.08]"
          >
            SIPROVAL
          </motion.span>
        </motion.div>

        <div className="relative z-10 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-6 sm:gap-8 lg:gap-10 xl:gap-12">
          {/* Left Column: Agent Inges */}
          <motion.div
            style={{ y: ingesY }}
            className="lg:col-span-5 flex justify-center order-2 lg:order-1"
          >
            <motion.div
              initial={{ opacity: 0, y: 95, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 1.1, delay: 0.15, ease: SIPROVAL_EASE }}
              className="relative w-[220px] sm:w-[260px] lg:w-[290px]"
            >
              <Image
                src="/assets/images/agent-inges.png"
                alt="Agent Inges"
                width={396}
                height={942}
                priority
                className="w-full h-auto object-contain drop-shadow-[0_28px_42px_rgba(0,30,68,0.32)]"
              />
            </motion.div>
          </motion.div>

          {/* Right Column: Clean Editorial Welcome Text */}
          <motion.div
            style={{ y: heroTextY }}
            className="lg:col-span-7 flex flex-col items-start text-left order-1 lg:order-2"
          >
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.1, ease: SIPROVAL_EASE }}
              className="flex flex-wrap items-center gap-2.5 mb-3 sm:mb-4"
            >
              <span className="text-xs font-bold uppercase tracking-widest text-blue-100">
                SI MANDALIKA
              </span>
              {user && (
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-white/15 text-white backdrop-blur-xs">
                  Hai, {firstName} &bull; {shortRole}
                </span>
              )}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.95, delay: 0.2, ease: SIPROVAL_EASE }}
              className="text-[30px] min-[400px]:text-[34px] sm:text-5xl lg:text-[50px] xl:text-[58px] 2xl:text-[64px] font-extrabold text-white tracking-[-0.025em] leading-[1.1] mb-3 sm:mb-5"
            >
              SIPROVAL BBPOM di Mataram 2.0
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.95, delay: 0.3, ease: SIPROVAL_EASE }}
              className="text-[15px] sm:text-lg xl:text-xl text-white/90 leading-relaxed max-w-xl font-normal"
            >
              Sistem Informasi Program dan Evaluasi terpadu untuk monitoring,
              evaluasi, anggaran, dan pelaporan kinerja Balai Besar POM di
              Mataram.
            </motion.p>

          </motion.div>
        </div>
      </section>

      {/* =====================================================================
          SCROLL-SCRUBBED STATEMENT BRIDGE (Transition to Dokumen Kinerja)
      ====================================================================== */}
      <SiprovalWordScrub
        badge="Ekosistem Kinerja Terpadu"
        text="Setiap capaian kinerja harus terukur dan terdokumentasi secara akurat. SIPROVAL menyatukan target perencanaan, realisasi anggaran, dan evaluasi bulanan dalam satu ekosistem terpadu."
        highlightWords={[
          "terukur",
          "akurat",
          "siproval",
          "perencanaan",
          "anggaran",
          "evaluasi",
          "terpadu",
        ]}
      />

      {/* =====================================================================
          REPOSITORI KINERJA BALAI (Pusat Dokumen & Informasi Kinerja)
      ====================================================================== */}
      <Suspense fallback={null}>
        <SiprovalDocumentHub />
      </Suspense>

      {/* =====================================================================
          DEEP BLUE ARCHITECTURAL FOOTER
      ====================================================================== */}
      <footer className="relative overflow-hidden bg-[linear-gradient(180deg,#002855_0%,#001226_100%)] text-white pt-16 pb-10 px-6 sm:px-10 lg:px-16">
        {/* Subtle Giant Watermark at Bottom */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute left-1/2 -bottom-[3vw] -translate-x-1/2 w-full text-center overflow-hidden"
        >
          <span className="block text-[15vw] font-extrabold uppercase tracking-[-0.04em] leading-none text-white/[0.04]">
            SIPROVAL
          </span>
        </div>

        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 pb-10">
            <SiprovalFadeUp>
              <div className="flex items-center gap-3 mb-3">
                <div className="h-9 w-9 rounded-lg bg-white p-1 flex items-center justify-center">
                  <Image
                    src="/assets/images/bpom.webp"
                    alt="Logo BBPOM"
                    width={36}
                    height={36}
                    className="h-full w-full object-contain"
                  />
                </div>
                <span className="text-base font-extrabold tracking-tight text-white">
                  SIPROVAL &bull; BBPOM di Mataram
                </span>
              </div>
              <p className="text-xs sm:text-sm text-blue-100/80 max-w-md leading-relaxed">
                Sistem Informasi Program dan Evaluasi terpadu Balai Besar
                Pengawas Obat dan Makanan di Mataram.
              </p>
            </SiprovalFadeUp>

            <SiprovalFadeUp delay={0.1}>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <SiprovalNavLink
                  href="#beranda"
                  label="Beranda"
                  className="text-xs sm:text-sm text-blue-100 hover:text-white"
                />
                <SiprovalNavLink
                  href={HANDBOOK_URL}
                  download={HANDBOOK_FILE_NAME}
                  label="Unduh Buku Panduan"
                  className="text-xs sm:text-sm text-blue-100 hover:text-white"
                />
                <Link
                  href={WHATS_NEW_URL}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-blue-100 hover:text-white font-medium"
                >
                  <span>What&apos;s New</span>
                  <span className="bg-white/20 text-white px-2 py-0.5 rounded-full text-[10px] font-bold">
                    V.2
                  </span>
                </Link>
              </div>
            </SiprovalFadeUp>
          </div>

          <SiprovalLineDraw className="bg-white/15" />

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-blue-100/75">
            <span>
              &copy; {new Date().getFullYear()} Balai Besar POM di Mataram.
              Seluruh hak cipta dilindungi.
            </span>

            <SiprovalPillButton
              href="#beranda"
              label="Kembali ke Atas"
              arrowDirection="up"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15"
            />
          </div>
        </div>
      </footer>
    </div>
  );
}
