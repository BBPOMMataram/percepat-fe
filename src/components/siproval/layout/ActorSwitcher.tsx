"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import type { SiprovalRole, SiprovalRoleId } from "./siprovalRoles";

type PanelProps = {
  id?: string;
  roles: SiprovalRole[];
  currentRoleId: SiprovalRoleId | null;
  onSelect: () => void;
};

/** Daftar aktor yang bisa dipilih (dibuka dari tombol pemilih aktor di sidebar atau header). */
export function ActorSwitcherPanel({ id, roles, currentRoleId, onSelect }: PanelProps) {
  return (
    <div
      id={id}
      role="menu"
      aria-label="Pilih aktor"
      className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-800 shadow-2xl"
    >
      <p className="px-2.5 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
        Pindah ke aktor
      </p>
      <ul className="space-y-0.5">
        {roles.map((item) => {
          const isCurrent = item.id === currentRoleId;
          const content = (
            <>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  isCurrent ? "bg-[#014083] text-white" : "bg-[#014083]/10 text-[#014083]"
                }`}
              >
                <Icon icon={item.icon} width={17} height={17} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold">{item.role}</span>
                <span className="block truncate text-[11px] text-slate-500">{item.desc}</span>
              </span>
              {isCurrent && (
                <span className="shrink-0 rounded-md bg-[#014083]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#014083]">
                  Aktif
                </span>
              )}
            </>
          );

          return (
            <li key={item.id}>
              {isCurrent ? (
                <div
                  role="menuitem"
                  aria-current="page"
                  aria-disabled="true"
                  className="flex items-center gap-2.5 rounded-lg bg-slate-50 px-2.5 py-2"
                >
                  {content}
                </div>
              ) : (
                <Link
                  href={item.url}
                  role="menuitem"
                  onClick={onSelect}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors hover:bg-[#014083]/5"
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** "sidebar": tombol di kaki sidebar (popup ke atas); "header": tombol di samping Keluar (popup ke bawah). */
export type ActorSwitcherVariant = "sidebar" | "header";

type Props = {
  roles: SiprovalRole[];
  currentRoleId: SiprovalRoleId | null;
  variant?: ActorSwitcherVariant;
  /** Sidebar dengan banyak menu ditampilkan lebih rapat. */
  compact?: boolean;
  /** Dipanggil setelah memilih aktor (mis. menutup sidebar di layar kecil). */
  onNavigate?: () => void;
};

/**
 * Pemilih aktor untuk akun dengan lebih dari satu aktor (mis. PIC yang juga TU): pindah aktor langsung
 * tanpa kembali ke portal. Keluar akun tetap lewat tombol Keluar di header.
 */
export default function ActorSwitcher({ roles, currentRoleId, variant = "sidebar", compact = false, onNavigate }: Props) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const isHeader = variant === "header";

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const iconSize = compact ? 18 : 20;
  const panel = open && (
    <div className={isHeader ? "absolute right-0 top-full z-40 mt-2 w-72" : "absolute bottom-full left-0 right-0 z-10 mb-2"}>
      <ActorSwitcherPanel
        id={panelId}
        roles={roles}
        currentRoleId={currentRoleId}
        onSelect={() => {
          setOpen(false);
          onNavigate?.();
        }}
      />
    </div>
  );
  const buttonA11y = {
    "aria-haspopup": "menu" as const,
    "aria-expanded": open,
    "aria-controls": open ? panelId : undefined,
  };

  if (isHeader) {
    return (
      <div ref={wrapperRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          title="Pilih aktor (PIC, TU, dll.) tanpa kembali ke portal"
          {...buttonA11y}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-xs transition-all hover:bg-slate-100 hover:text-[#014083] ${
            open ? "border-[#014083]/30 bg-slate-100 text-[#014083]" : "border-slate-200 bg-slate-50 text-slate-700"
          }`}
        >
          <Icon icon="solar:users-group-rounded-bold" width={16} height={16} className="text-[#005baa]" />
          <span className="hidden sm:inline">Pilih Aktor</span>
          <Icon
            icon="solar:alt-arrow-down-linear"
            width={14}
            height={14}
            className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </button>
        {panel}
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className="relative">
      {panel}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        {...buttonA11y}
        className={`flex w-full items-center rounded-xl text-white/70 transition-colors hover:bg-white/10 hover:text-white ${
          open ? "bg-white/10 text-white" : ""
        } ${
          compact
            ? "gap-2.5 px-3.5 py-2 [@media(max-height:760px)]:py-1.5"
            : "gap-3 px-4 py-2.5 [@media(max-height:760px)]:py-2"
        }`}
      >
        <Icon icon="solar:users-group-rounded-bold" width={iconSize} height={iconSize} />
        <span className={`${compact ? "text-[13px]" : "text-sm"} flex-1 text-left font-medium`}>Pilih Aktor</span>
        <Icon
          icon="solar:alt-arrow-down-linear"
          width={14}
          height={14}
          className={`transition-transform duration-200 ${open ? "" : "rotate-180"}`}
        />
      </button>
    </div>
  );
}
