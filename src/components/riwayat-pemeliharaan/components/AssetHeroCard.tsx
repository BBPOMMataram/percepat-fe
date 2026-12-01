"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import type {
  ActiveMaintenanceSession,
  AssetMetadata,
  MaintenanceOfficer,
  MaintenanceRecord,
} from "../types";
import {
  formatAssetKodeNupTipe,
  formatDateDisplay,
  getActivityDynamicStatus,
} from "../helpers";

interface AssetHeroCardProps {
  assetStatus: "loading" | "found" | "not_found";
  assetInfo: AssetMetadata;
  availableAssets: AssetMetadata[];
  activeSession: ActiveMaintenanceSession | null;
  officers: MaintenanceOfficer[];
  latestRecord?: MaintenanceRecord;
  isPic?: boolean;
  onSelectAssetToken: (qrToken: string) => void;
  onOpenManagePicModal: (defaultTab: "assets" | "officers") => void;
}

export default function AssetHeroCard({
  assetStatus,
  assetInfo,
  availableAssets,
  activeSession,
  officers,
  latestRecord,
  isPic,
  onSelectAssetToken,
  onOpenManagePicModal,
}: AssetHeroCardProps) {
  const [isAssetDropdownOpen, setIsAssetDropdownOpen] = useState(false);
  const [assetSearchQuery, setAssetSearchQuery] = useState("");
  const assetDropdownRef = useRef<HTMLDivElement | null>(null);
  const assetSearchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isAssetDropdownOpen) return;
    assetSearchInputRef.current?.focus();

    const handleClickOutside = (event: MouseEvent) => {
      if (
        assetDropdownRef.current &&
        !assetDropdownRef.current.contains(event.target as Node)
      ) {
        setIsAssetDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsAssetDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isAssetDropdownOpen]);

  const filteredAssets = useMemo(() => {
    const q = assetSearchQuery.trim().toLowerCase();
    if (!q) return availableAssets;
    const tokens = q.split(/\s+/).filter(Boolean);
    return availableAssets.filter((a) => {
      const hay = [
        formatAssetKodeNupTipe(a),
        a.kode,
        a.nup !== null && a.nup !== undefined ? String(a.nup) : "",
        a.tipe,
        a.merk,
        a.name,
        a.asset_code,
        a.category,
        a.description,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [availableAssets, assetSearchQuery]);
  if (assetStatus === "loading") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-2xs">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#005baa]">
          <Icon icon="solar:refresh-circle-bold" width={26} className="animate-spin" />
        </div>
        <h2 className="text-sm font-bold text-slate-800">
          Memuat Data Aset Pemeliharaan...
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Menghubungkan ke database SIMPEL BMN
        </p>
      </div>
    );
  }

  if (assetStatus === "not_found") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 text-center shadow-2xs">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Icon icon="solar:box-minimalistic-linear" width={30} />
        </div>
        <h2 className="text-base font-bold text-slate-800">
          Belum Ada Data Aset Pemeliharaan
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
          Saat ini belum ada aset pemeliharaan yang terdaftar di database SIMPEL BMN.
          {isPic
            ? " Sebagai PIC SIMPEL BMN, Anda dapat langsung menambahkan aset pemeliharaan baru melalui tombol di bawah ini."
            : " Silakan hubungi PIC SIMPEL BMN untuk menambahkan aset pemeliharaan."}
        </p>

        {isPic && (
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => onOpenManagePicModal("assets")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#005baa] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#004885] active:scale-95 transition"
            >
              <Icon icon="solar:add-circle-bold" width={16} />
              <span>+ Tambah Aset Pemeliharaan Baru</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Bar Pemilihan Aset (Di Atas Hero, Di Bawah Navbar) */}
      {availableAssets.length > 1 && (
        <div
          className="relative rounded-2xl border border-blue-200/80 bg-white px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          ref={assetDropdownRef}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#005baa] border border-blue-100">
              <Icon icon="solar:box-minimalistic-bold" width={18} />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                Aset Sedang Dipantau ({availableAssets.length} Aset Tersedia)
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-900 block truncate leading-snug">
                {formatAssetKodeNupTipe(assetInfo)}
              </span>
            </div>
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsAssetDropdownOpen((prev) => !prev)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#005baa] hover:bg-[#004885] px-4 py-2 text-xs font-bold text-white shadow-xs active:scale-95 transition"
              title="Cari & pilih aset pemeliharaan"
            >
              <Icon icon="solar:transfer-horizontal-bold" width={15} />
              <span>Pilih Aset</span>
              <Icon
                icon={
                  isAssetDropdownOpen
                    ? "solar:alt-arrow-up-bold"
                    : "solar:alt-arrow-down-bold"
                }
                width={13}
                className="text-sky-200"
              />
            </button>

            {isAssetDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-full sm:w-[400px] rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xl z-40 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                <div className="p-2.5 border-b border-slate-100 bg-slate-50/80">
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-slate-400">
                      <Icon icon="solar:magnifer-linear" width={14} />
                    </span>
                    <input
                      ref={assetSearchInputRef}
                      type="text"
                      value={assetSearchQuery}
                      onChange={(e) => setAssetSearchQuery(e.target.value)}
                      placeholder="Cari kode, NUP, tipe, atau nama aset..."
                      className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-7 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:outline-none"
                    />
                    {assetSearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setAssetSearchQuery("");
                          assetSearchInputRef.current?.focus();
                        }}
                        className="absolute inset-y-0 right-0 flex items-center pr-2 text-slate-400 hover:text-slate-600"
                        title="Bersihkan pencarian"
                      >
                        <Icon icon="solar:close-circle-bold" width={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {filteredAssets.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      Aset tidak ditemukan.
                    </div>
                  ) : (
                    filteredAssets.map((a) => {
                      const isSelected = a.qr_token === assetInfo.qr_token;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setIsAssetDropdownOpen(false);
                            setAssetSearchQuery("");
                            if (!isSelected) {
                              onSelectAssetToken(a.qr_token);
                            }
                          }}
                          className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 transition ${
                            isSelected
                              ? "bg-blue-50 text-[#005baa] font-bold"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="leading-snug">
                            {formatAssetKodeNupTipe(a)}
                          </span>
                          {isSelected && (
                            <Icon
                              icon="solar:check-circle-bold"
                              width={15}
                              className="shrink-0 text-[#005baa]"
                            />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hero Card Aset Aktif */}
      <div className="relative rounded-2xl bg-gradient-to-r from-[#072448] via-[#0b3c68] to-[#005baa] p-4 sm:p-6 text-white shadow-md">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-blue-400/10 blur-2xl" />
          <div className="absolute right-24 bottom-0 h-40 w-40 rounded-full bg-sky-300/10 blur-xl" />
        </div>

        {/* Baris Atas: Status Kesiapan Aset & Kode BMN */}
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
            {activeSession ? (
              <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] sm:text-xs font-bold text-amber-200 border border-amber-300/40 backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping shrink-0" />
                <span className="leading-snug">
                  Kondisi: {getActivityDynamicStatus(activeSession.activityType)}
                  {activeSession.executorName
                    ? ` (${activeSession.executorName})`
                    : ""}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] sm:text-xs font-bold text-emerald-200 border border-emerald-300/30 backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span>Kondisi: Siaga (Standby)</span>
              </span>
            )}
          </div>

        <span className="text-[10px] sm:text-[11px] font-mono text-sky-200/90 tracking-wide break-words">
          KODE BMN: {assetInfo.asset_code} &bull; {assetInfo.category.toUpperCase()}
        </span>
      </div>

      {/* Baris Tengah: Judul Aset & Petugas Resmi */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 sm:pb-4 border-b border-white/15">
        <div className="min-w-0">
          <h2 className="text-base sm:text-2xl font-black tracking-tight text-white uppercase leading-snug sm:leading-tight break-words">
            {assetInfo.name}
          </h2>
          {/* Petugas Resmi yang Ditugaskan */}
          <div className="mt-2.5 flex items-start sm:items-center gap-1.5 text-[11px] text-sky-200/90 flex-wrap">
            <span className="font-semibold text-white inline-flex items-center gap-1 shrink-0">
              <Icon icon="solar:shield-check-bold" width={14} className="text-emerald-300" />
              Petugas Ditunjuk PIC:
            </span>
            <span className="bg-white/15 px-2 py-0.5 rounded-md font-mono text-white text-[10px] leading-relaxed break-words">
              {officers.length > 0 ? officers.map((o) => o.name).join(", ") : "-"}
            </span>
          </div>
        </div>
      </div>

      {/* Baris Bawah: Catatan Operasional Terakhir */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 text-[11px] sm:text-xs text-sky-100/90">
        <div className="flex items-start sm:items-center gap-2">
          <Icon
            icon="solar:info-circle-bold"
            width={15}
            className="text-amber-300 shrink-0 mt-0.5 sm:mt-0"
          />
          <span className="leading-relaxed">
            {latestRecord ? (
              <>
                <strong>Catatan Operasional:</strong> Aset terakhir dipelihara pada{" "}
                <strong>{formatDateDisplay(latestRecord.date)}</strong> oleh{" "}
                <strong>{latestRecord.executorName}</strong> selama{" "}
                <strong>{latestRecord.durationMinutes}</strong> menit.
              </>
            ) : (
              <>
                <strong>Catatan Operasional:</strong> Belum ada catatan pemeliharaan
                tercatat di sistem. Aset dalam kondisi siaga (standby).
              </>
            )}
          </span>
        </div>
      </div>
      </div>
    </div>
  );
}

