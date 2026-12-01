"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Icon } from "@iconify/react";
import type {
  AssetMetadata,
  MaintenanceOfficer,
  MasterBarangItem,
} from "../types";
import { formatAssetKodeNupTipe } from "../helpers";

interface ManagePicModalProps {
  isOpen: boolean;
  initialTab: "assets" | "officers";
  activeAssetGroup?: "umum" | "mobil";
  onClose: () => void;
  availableAssets: AssetMetadata[];
  activeAssetToken: string;
  masterBarangs: MasterBarangItem[];
  totalMasterBarangs?: number | null;
  loadingMasterBarangs: boolean;
  officers: MaintenanceOfficer[];
  authEmployees: any[];
  loadingEmployees: boolean;
  onSearchMasterBarangs?: (query: string) => void;
  onSelectActiveAsset: (qrToken: string) => void;
  onCreateAssetFromMaster: (
    barang: MasterBarangItem | MasterBarangItem[]
  ) => Promise<boolean>;
  onDeleteAsset: (id: number, name: string) => Promise<void>;
  onAddOfficer: (payload: {
    maintenance_asset_id?: number | null;
    asset_group: "umum" | "mobil";
    name: string;
    email: string;
    auth_user_id: string | number | null;
    nip: string;
  }) => Promise<boolean>;
  onDeleteOfficer: (id: number, name: string) => void;
}

export default function ManagePicModal({
  isOpen,
  initialTab,
  activeAssetGroup = "umum",
  onClose,
  availableAssets,
  activeAssetToken,
  masterBarangs,
  totalMasterBarangs = null,
  loadingMasterBarangs,
  officers,
  authEmployees,
  loadingEmployees,
  onSearchMasterBarangs,
  onSelectActiveAsset,
  onCreateAssetFromMaster,
  onDeleteAsset,
  onAddOfficer,
  onDeleteOfficer,
}: ManagePicModalProps) {
  const [activeTab, setActiveTab] = useState<"assets" | "officers">(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(availableAssets.length === 0 ? "assets" : initialTab);
    }
  }, [isOpen, initialTab, availableAssets.length]);

  // State Pilih Master Barang (Tab 1: Kelola Aset BMN — Mendukung Multi-Select)
  const [searchBarangQuery, setSearchBarangQuery] = useState("");
  const [selectedMasterBarangs, setSelectedMasterBarangs] = useState<
    MasterBarangItem[]
  >([]);
  const [isBarangDropdownOpen, setIsBarangDropdownOpen] = useState(false);
  const [savingAsset, setSavingAsset] = useState(false);
  const barangDropdownRef = useRef<HTMLDivElement | null>(null);

  // State Form Tambah Petugas (Tab 2: Kelola Petugas per Kelompok Aset: 'umum' vs 'mobil')
  const [selectedOfficerGroup, setSelectedOfficerGroup] = useState<
    "umum" | "mobil"
  >(activeAssetGroup);
  const [selectedEmployee, setSelectedEmployee] = useState<any | null>(null);
  const [searchEmployeeQuery, setSearchEmployeeQuery] = useState("");
  const [isEmployeeDropdownOpen, setIsEmployeeDropdownOpen] = useState(false);
  const [savingOfficer, setSavingOfficer] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedOfficerGroup(activeAssetGroup);
    }
  }, [isOpen, activeAssetGroup]);

  // Tutup dropdown Master Barang jika klik di luar area pencarian
  useEffect(() => {
    if (!isBarangDropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        barangDropdownRef.current &&
        !barangDropdownRef.current.contains(event.target as Node)
      ) {
        setIsBarangDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isBarangDropdownOpen]);

  // Pencarian server-side ke tabel barangs SIMPEL BMN (dengan debounce 300ms)
  useEffect(() => {
    if (!isOpen || activeTab !== "assets" || !onSearchMasterBarangs) return;

    const timer = setTimeout(() => {
      onSearchMasterBarangs(searchBarangQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [isOpen, activeTab, searchBarangQuery, onSearchMasterBarangs]);

  // Filter Master Barang: sembunyikan barang yang sudah ditambahkan ke daftar aset pemeliharaan
  const filteredMasterBarangs = useMemo(() => {
    const existingBarangIds = new Set(
      availableAssets
        .map((a) => a.barang_id)
        .filter((id): id is number => typeof id === "number" && id > 0)
    );
    const existingCodes = new Set(
      availableAssets.map((a) => (a.asset_code || "").toLowerCase().trim())
    );

    const rawQuery = searchBarangQuery.toLowerCase().trim();
    const tokens = rawQuery
      ? rawQuery
          .split(/\s+/)
          .filter(
            (t) => t.length > 0 && !(t === "nup" && rawQuery.split(/\s+/).length > 1)
          )
      : [];

    return masterBarangs.filter((item) => {
      if (existingBarangIds.has(item.id)) return false;
      if (existingCodes.has((item.asset_code || "").toLowerCase().trim())) {
        return false;
      }

      if (tokens.length === 0) return true;
      const searchableText = [
        item.display_name,
        item.nama,
        item.kode,
        item.nup !== undefined && item.nup !== null ? `nup ${item.nup}` : "",
        item.merk,
        item.tipe,
        item.lokasi,
        item.kondisi,
        item.asset_code,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return tokens.every((tok) => searchableText.includes(tok));
    });
  }, [masterBarangs, availableAssets, searchBarangQuery]);

  const selectedMasterIds = useMemo(
    () => new Set(selectedMasterBarangs.map((b) => b.id)),
    [selectedMasterBarangs]
  );

  const isAllFilteredSelected = useMemo(
    () =>
      filteredMasterBarangs.length > 0 &&
      filteredMasterBarangs.every((item) => selectedMasterIds.has(item.id)),
    [filteredMasterBarangs, selectedMasterIds]
  );

  const toggleSelectMasterBarang = (item: MasterBarangItem) => {
    setSelectedMasterBarangs((prev) => {
      const exists = prev.some((b) => b.id === item.id);
      if (exists) {
        return prev.filter((b) => b.id !== item.id);
      }
      return [...prev, item];
    });
  };

  const handleToggleSelectAllFiltered = () => {
    if (filteredMasterBarangs.length === 0) return;
    if (isAllFilteredSelected) {
      const filteredIds = new Set(filteredMasterBarangs.map((b) => b.id));
      setSelectedMasterBarangs((prev) =>
        prev.filter((b) => !filteredIds.has(b.id))
      );
    } else {
      setSelectedMasterBarangs((prev) => {
        const map = new Map<number, MasterBarangItem>();
        prev.forEach((b) => map.set(b.id, b));
        filteredMasterBarangs.forEach((b) => map.set(b.id, b));
        return Array.from(map.values());
      });
    }
  };

  const umumOfficers = useMemo(
    () => officers.filter((o) => (o.asset_group || "umum") === "umum"),
    [officers]
  );
  const mobilOfficers = useMemo(
    () => officers.filter((o) => o.asset_group === "mobil"),
    [officers]
  );
  const activeGroupOfficers =
    selectedOfficerGroup === "mobil" ? mobilOfficers : umumOfficers;

  // Filter daftar pegawai: dukung pencarian multi-kata (nama, call_name, email, NIP)
  // Tandai yang sudah terdaftar pada kelompok aset terpilih ('umum' atau 'mobil')
  const filteredAuthEmployees = useMemo(() => {
    const existingOfficerNames = new Set(
      activeGroupOfficers.map((o) => (o.name || "").toLowerCase().trim())
    );

    const rawQ = searchEmployeeQuery.toLowerCase().trim();
    const tokens = rawQ ? rawQ.split(/\s+/).filter(Boolean) : [];

    return authEmployees
      .filter((emp) => {
        if (tokens.length === 0) return true;
        const searchable = [
          emp.name,
          emp.call_name,
          emp.email,
          emp.employee?.nip,
          emp.employee?.gelar_depan,
          emp.employee?.gelar_belakang,
          emp.employee?.jabatan,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return tokens.every((tok) => searchable.includes(tok));
      })
      .map((emp) => {
        const key = (emp.name || "").toLowerCase().trim();
        return {
          ...emp,
          _alreadyRegistered: existingOfficerNames.has(key),
        };
      });
  }, [authEmployees, activeGroupOfficers, searchEmployeeQuery]);

  if (!isOpen) return null;

  const handleSubmitMasterAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedMasterBarangs.length === 0) return;

    setSavingAsset(true);
    try {
      const ok = await onCreateAssetFromMaster(selectedMasterBarangs);
      if (ok) {
        setSelectedMasterBarangs([]);
        setSearchBarangQuery("");
        setIsBarangDropdownOpen(false);
      }
    } finally {
      setSavingAsset(false);
    }
  };

  const handleSubmitOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetName = selectedEmployee
      ? selectedEmployee.name
      : searchEmployeeQuery.trim();
    if (!targetName) return;

    setSavingOfficer(true);
    try {
      const ok = await onAddOfficer({
        maintenance_asset_id: null,
        asset_group: selectedOfficerGroup,
        name: targetName,
        email: selectedEmployee?.email || "",
        auth_user_id: selectedEmployee?.id || null,
        nip: selectedEmployee?.employee?.nip || selectedEmployee?.nik || "-",
      });
      if (ok) {
        setSelectedEmployee(null);
        setSearchEmployeeQuery("");
        setIsEmployeeDropdownOpen(false);
      }
    } finally {
      setSavingOfficer(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4 no-print print:hidden">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl animate-in fade-in slide-in-from-bottom-4 sm:zoom-in-95 duration-150">
        {/* Header Modal */}
        <div className="shrink-0 border-b border-slate-200 bg-slate-50/80 px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
              <Icon icon="solar:settings-Minimalistic-bold" width={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Panel PIC SIMPEL BMN: Kelola Aset & Petugas
              </h3>
              <p className="text-[11px] text-slate-500">
                Pilih aset dari Master Barang BMN dan atur petugas pelaksana pemeliharaan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <Icon icon="solar:close-circle-bold" width={20} />
          </button>
        </div>

        {/* Navigasi Tab: 1. Kelola Aset BMN | 2. Kelola Petugas */}
        <div className="shrink-0 flex border-b border-slate-200 bg-slate-100/70 px-4 pt-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("assets")}
            className={`inline-flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-xs font-bold border-b-2 transition ${
              activeTab === "assets"
                ? "border-[#005baa] bg-white text-[#005baa] shadow-2xs"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Icon icon="solar:box-minimalistic-bold" width={15} />
            <span>1. Kelola Aset BMN ({availableAssets.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("officers")}
            className={`inline-flex items-center gap-1.5 rounded-t-xl px-4 py-2 text-xs font-bold border-b-2 transition ${
              activeTab === "officers"
                ? "border-indigo-600 bg-white text-indigo-700 shadow-2xs"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Icon icon="solar:users-group-rounded-bold" width={15} />
            <span>2. Kelola Petugas ({officers.length})</span>
          </button>
        </div>

        {/* Isi Modal Berdasarkan Tab */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
          {activeTab === "assets" ? (
            <>
              {/* TAB 1: PILIH DARI MASTER BARANG SIMPEL BMN (TANPA INPUT MANUAL) */}
              <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#005baa] font-bold text-xs">
                    <Icon icon="solar:add-circle-bold" width={16} />
                    <span>Tambah Aset dari Master Barang SIMPEL BMN</span>
                  </div>
                  <span className="text-[10px] text-slate-500">
                    {loadingMasterBarangs
                      ? "Mencari data master..."
                      : searchBarangQuery.trim()
                        ? `${filteredMasterBarangs.length} barang cocok`
                        : totalMasterBarangs !== null
                          ? `${totalMasterBarangs.toLocaleString("id-ID")} barang tersedia`
                          : `${filteredMasterBarangs.length} barang tersedia`}
                  </span>
                </div>

                <form onSubmit={handleSubmitMasterAsset} className="space-y-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Cari & Centang Aset dari Master Barang (Bisa Pilih Banyak){" "}
                      <span className="text-rose-500">*</span>
                    </label>

                    <div className="relative" ref={barangDropdownRef}>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                          <Icon icon="solar:magnifer-linear" width={15} />
                        </span>
                        <input
                          type="text"
                          placeholder="Ketik nama barang, merk (misal: mini bus / toyota), tipe, lokasi, atau kode BMN..."
                          value={searchBarangQuery}
                          onFocus={() => setIsBarangDropdownOpen(true)}
                          onChange={(e) => {
                            setSearchBarangQuery(e.target.value);
                            setIsBarangDropdownOpen(true);
                          }}
                          className="w-full rounded-xl border border-blue-200 bg-white pl-9 pr-16 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:border-[#005baa] focus:outline-none transition shadow-2xs"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-2 gap-1">
                          {searchBarangQuery && (
                            <button
                              type="button"
                              onClick={() => {
                                setSearchBarangQuery("");
                                setIsBarangDropdownOpen(true);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-600"
                              title="Bersihkan pencarian"
                            >
                              <Icon icon="solar:close-circle-bold" width={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setIsBarangDropdownOpen((prev) => !prev)
                            }
                            className="p-1 text-slate-500 hover:text-[#005baa]"
                            title="Buka/Tutup Daftar Barang"
                          >
                            <Icon
                              icon={
                                isBarangDropdownOpen
                                  ? "solar:alt-arrow-up-bold"
                                  : "solar:alt-arrow-down-bold"
                              }
                              width={14}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Dropdown Daftar Master Barang (Multi-Select) */}
                      {isBarangDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 max-h-72 flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100">
                          {!loadingMasterBarangs &&
                            filteredMasterBarangs.length > 0 && (
                              <div className="shrink-0 flex items-center justify-between gap-2 bg-slate-50 border-b border-slate-200/80 px-3.5 py-2 text-[11px]">
                                <button
                                  type="button"
                                  onClick={handleToggleSelectAllFiltered}
                                  className="inline-flex items-center gap-1.5 font-semibold text-[#005baa] hover:underline"
                                >
                                  <Icon
                                    icon={
                                      isAllFilteredSelected
                                        ? "solar:check-square-bold"
                                        : "solar:stop-linear"
                                    }
                                    width={15}
                                  />
                                  <span>
                                    {isAllFilteredSelected
                                      ? `Batal Pilih Semua Hasil (${filteredMasterBarangs.length})`
                                      : `Pilih Semua Hasil (${filteredMasterBarangs.length})`}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setIsBarangDropdownOpen(false)}
                                  className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100 transition"
                                >
                                  Selesai Pilih
                                </button>
                              </div>
                            )}

                          <div className="overflow-y-auto divide-y divide-slate-100">
                            {loadingMasterBarangs ? (
                              <div className="p-4 text-center text-slate-400 text-xs">
                                Memuat daftar master barang dari database SIMPEL BMN...
                              </div>
                            ) : filteredMasterBarangs.length === 0 ? (
                              <div className="p-4 text-center text-slate-400 text-xs">
                                Tidak ada barang yang cocok atau barang sudah ditambahkan ke daftar aset.
                              </div>
                            ) : (
                              filteredMasterBarangs.map((item) => {
                                const isSelected = selectedMasterIds.has(item.id);
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => toggleSelectMasterBarang(item)}
                                    className={`w-full text-left px-3.5 py-2.5 transition flex items-center justify-between gap-2.5 text-xs group ${
                                      isSelected
                                        ? "bg-blue-50/90 hover:bg-blue-100/70"
                                        : "hover:bg-blue-50/50"
                                    }`}
                                  >
                                    <div className="flex items-start gap-2.5 min-w-0">
                                      <span
                                        className={`mt-0.5 shrink-0 ${
                                          isSelected
                                            ? "text-[#005baa]"
                                            : "text-slate-300 group-hover:text-slate-400"
                                        }`}
                                      >
                                        <Icon
                                          icon={
                                            isSelected
                                              ? "solar:check-square-bold"
                                              : "solar:stop-linear"
                                          }
                                          width={16}
                                        />
                                      </span>
                                      <div className="min-w-0">
                                        <div
                                          className={`font-bold truncate ${
                                            isSelected
                                              ? "text-[#005baa]"
                                              : "text-slate-900 group-hover:text-[#005baa]"
                                          }`}
                                        >
                                          {formatAssetKodeNupTipe(item)}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5 flex-wrap">
                                          <span>{item.nama}</span>
                                          {item.merk && item.merk !== "-" && (
                                            <>
                                              <span>&bull;</span>
                                              <span>Merk: {item.merk}</span>
                                            </>
                                          )}
                                          {item.lokasi && item.lokasi !== "-" && (
                                            <>
                                              <span>&bull;</span>
                                              <span>Lokasi: {item.lokasi}</span>
                                            </>
                                          )}
                                          {item.kondisi && (
                                            <>
                                              <span>&bull;</span>
                                              <span>Kondisi: {item.kondisi}</span>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                    <span
                                      className={`text-[10px] font-bold shrink-0 transition ${
                                        isSelected
                                          ? "text-emerald-600 opacity-100"
                                          : "text-[#005baa] opacity-0 group-hover:opacity-100"
                                      }`}
                                    >
                                      {isSelected ? "✓ Terpilih" : "+ Pilih"}
                                    </span>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Preview Daftar Barang Master yang Terpilih (Multi-Select Queue) */}
                    {selectedMasterBarangs.length > 0 && (
                      <div className="rounded-xl border border-blue-200 bg-white p-3 space-y-2 text-xs mt-2.5 shadow-2xs">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                          <div className="flex items-center gap-1.5 font-bold text-slate-800">
                            <Icon
                              icon="solar:check-circle-bold"
                              width={16}
                              className="text-emerald-600 shrink-0"
                            />
                            <span>
                              {selectedMasterBarangs.length} aset dipilih siap ditambahkan
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedMasterBarangs([])}
                            className="text-[10px] text-slate-400 hover:text-rose-600 underline font-semibold shrink-0"
                          >
                            Hapus Semua
                          </button>
                        </div>

                        <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 pr-1">
                          {selectedMasterBarangs.map((item) => (
                            <div
                              key={item.id}
                              className="py-1.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-slate-900 block truncate text-[11px]">
                                  {formatAssetKodeNupTipe(item)}
                                </span>
                                <div className="text-[10px] text-slate-500 flex items-center gap-1.5 flex-wrap">
                                  <span>{item.nama}</span>
                                  <span>&bull;</span>
                                  <span>{item.category}</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleSelectMasterBarang(item)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 shrink-0 transition"
                                title="Hapus dari pilihan"
                              >
                                <Icon icon="solar:close-circle-bold" width={15} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={savingAsset || selectedMasterBarangs.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#005baa] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#004885] active:scale-95 transition disabled:opacity-50"
                    >
                      <Icon icon="solar:check-circle-bold" width={15} />
                      <span>
                        {savingAsset
                          ? "Menyimpan..."
                          : selectedMasterBarangs.length > 1
                            ? `Tambahkan ${selectedMasterBarangs.length} Aset Sekaligus`
                            : "Tambahkan ke Aset Pemeliharaan"}
                      </span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Daftar Aset Pemeliharaan yang Terdaftar di Database */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Icon
                      icon="solar:layers-minimalistic-bold"
                      width={15}
                      className="text-[#005baa]"
                    />
                    <span>Daftar Aset Pemeliharaan Terdaftar</span>
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-400 font-mono">
                    {availableAssets.length} Aset
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                  <div className="divide-y divide-slate-100">
                    {availableAssets.length === 0 ? (
                      <div className="p-6 text-center text-slate-400">
                        Belum ada aset pemeliharaan di database. Silakan cari dan pilih aset dari Master Barang di atas.
                      </div>
                    ) : (
                      availableAssets.map((asset) => {
                        const isCurrent = asset.qr_token === activeAssetToken;
                        return (
                          <div
                            key={asset.id}
                            className={`p-3 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
                              isCurrent ? "bg-blue-50/50" : "hover:bg-slate-50"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-slate-900 text-xs truncate">
                                  {formatAssetKodeNupTipe(asset)}
                                </span>
                                {isCurrent && (
                                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                                    Sedang Ditampilkan
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                {asset.name} &bull; Lokasi/Kategori: <strong>{asset.category}</strong>
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {!isCurrent && (
                                <button
                                  type="button"
                                  onClick={() => onSelectActiveAsset(asset.qr_token)}
                                  className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#005baa] hover:bg-blue-100 transition"
                                >
                                  Buka Aset
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onDeleteAsset(asset.id, asset.name)}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition inline-flex items-center gap-1"
                              >
                                <Icon icon="solar:trash-bin-trash-bold" width={12} />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* TAB 2: FORM TAMBAH & DAFTAR PETUGAS PEMELIHARAAN (TERPISAH ANTARA ASET UMUM & ASET MOBIL 3020102003) */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOfficerGroup("umum");
                    setSelectedEmployee(null);
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    selectedOfficerGroup === "umum"
                      ? "border-indigo-500 bg-indigo-50 text-indigo-900 shadow-2xs"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-xs">Aset Umum</span>
                    <span className="rounded-full bg-white/90 border border-slate-200 px-1.5 py-0.2 text-[10px] font-mono font-bold text-slate-700">
                      {umumOfficers.length}
                    </span>
                  </div>
                  <p className="text-[10px] opacity-80 mt-0.5">
                    Genset, AC, &amp; aset non-mobil lainnya
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedOfficerGroup("mobil");
                    setSelectedEmployee(null);
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    selectedOfficerGroup === "mobil"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-900 shadow-2xs"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-xs">Aset Mobil</span>
                    <span className="rounded-full bg-white/90 border border-slate-200 px-1.5 py-0.2 text-[10px] font-mono font-bold text-slate-700">
                      {mobilOfficers.length}
                    </span>
                  </div>
                  <p className="text-[10px] opacity-80 mt-0.5">
                    Seluruh mobil kode 3020102003
                  </p>
                </button>
              </div>

              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs">
                      <Icon icon="solar:user-plus-bold" width={16} />
                      <span>
                        {selectedOfficerGroup === "mobil"
                          ? "Tambah Petugas Khusus Aset Mobil (Semua Mobil)"
                          : "Tambah Petugas Aset Umum (Genset, AC, dll.)"}
                      </span>
                    </div>
                    <p className="text-[11px] text-indigo-700/80 mt-0.5">
                      {selectedOfficerGroup === "mobil"
                        ? "Petugas yang ditambahkan otomatis bertanggung jawab dan dapat memantau seluruh aset mobil (kode 3020102003)."
                        : "Petugas yang ditambahkan otomatis memiliki akses monitoring & pencatatan untuk seluruh aset non-mobil (Genset, AC, dll.)."}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSubmitOfficer} className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block font-semibold text-slate-700">
                        Pilih Pegawai dari Akun SSO BPOM{" "}
                        <span className="text-rose-500">*</span>
                      </label>
                      {authEmployees.length > 0 && (
                        <span className="text-[10px] text-slate-400">
                          {searchEmployeeQuery.trim()
                            ? `${filteredAuthEmployees.length} pegawai ditemukan`
                            : `Total: ${authEmployees.length} pegawai`}
                        </span>
                      )}
                    </div>

                    <div className="relative">
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400">
                          <Icon icon="solar:magnifer-linear" width={15} />
                        </span>
                        <input
                          type="text"
                          placeholder="Ketik nama pegawai, email, atau NIP untuk mencari..."
                          value={searchEmployeeQuery}
                          onFocus={() => setIsEmployeeDropdownOpen(true)}
                          onChange={(e) => {
                            setSearchEmployeeQuery(e.target.value);
                            setSelectedEmployee(null);
                            setIsEmployeeDropdownOpen(true);
                          }}
                          className="w-full rounded-xl border border-indigo-200 bg-white pl-9 pr-8 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-600 focus:outline-none transition shadow-2xs"
                        />
                        {searchEmployeeQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchEmployeeQuery("");
                              setSelectedEmployee(null);
                              setIsEmployeeDropdownOpen(false);
                            }}
                            className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-slate-600"
                            title="Hapus pencarian"
                          >
                            <Icon icon="solar:close-circle-bold" width={15} />
                          </button>
                        )}
                      </div>

                      {/* Dropdown Hasil Pencarian Pegawai */}
                      {isEmployeeDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl z-50 divide-y divide-slate-100 animate-in fade-in zoom-in-95 duration-100">
                          {loadingEmployees ? (
                            <div className="p-3 text-center text-slate-400 text-xs">
                              Memuat data pegawai dari SSO Auth BPOM...
                            </div>
                          ) : filteredAuthEmployees.length === 0 ? (
                            <div className="p-3 text-center text-slate-400 text-xs">
                              Pegawai tidak ditemukan pada akun aktif SSO BPOM.
                            </div>
                          ) : (
                            filteredAuthEmployees.slice(0, 50).map((emp) => {
                              const already = Boolean(emp._alreadyRegistered);
                              return (
                                <button
                                  key={emp.id}
                                  type="button"
                                  disabled={already}
                                  onClick={() => {
                                    if (already) return;
                                    setSelectedEmployee(emp);
                                    setSearchEmployeeQuery(emp.name);
                                    setIsEmployeeDropdownOpen(false);
                                  }}
                                  className={`w-full text-left px-3.5 py-2.5 transition flex items-center justify-between gap-2 text-xs group ${
                                    already
                                      ? "bg-slate-50/70 opacity-70 cursor-not-allowed"
                                      : "hover:bg-indigo-50/80"
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <span className="font-semibold text-slate-800 group-hover:text-indigo-900 block truncate">
                                      {emp.name}
                                    </span>
                                    {(emp.employee?.jabatan || emp.email) && (
                                      <span className="text-[10px] text-slate-400 block truncate">
                                        {emp.employee?.jabatan || emp.email}
                                      </span>
                                    )}
                                  </div>
                                  {already ? (
                                    <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-semibold shrink-0">
                                      ✓ Sudah Terdaftar
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-indigo-600 font-semibold opacity-0 group-hover:opacity-100 transition shrink-0">
                                      + Pilih
                                    </span>
                                  )}
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>

                    {selectedEmployee && (
                      <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-2.5 flex items-center justify-between text-xs text-indigo-950 mt-2">
                        <div className="flex items-center gap-2">
                          <Icon
                            icon="solar:check-circle-bold"
                            width={16}
                            className="text-emerald-600 shrink-0"
                          />
                          <div>
                            <span className="font-bold block leading-tight">
                              {selectedEmployee.name}
                            </span>
                            <span className="text-[10px] text-indigo-700 block">
                              Siap diberi akses monitoring untuk seluruh aset BMN
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEmployee(null);
                            setSearchEmployeeQuery("");
                          }}
                          className="text-[10px] text-slate-400 hover:text-rose-600 underline font-medium"
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={savingOfficer || (!selectedEmployee && !searchEmployeeQuery.trim())}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-indigo-700 active:scale-95 transition disabled:opacity-50"
                    >
                      <Icon icon="solar:check-circle-bold" width={15} />
                      <span>
                        {savingOfficer
                          ? "Menyimpan..."
                          : "Beri Hak Akses Petugas"}
                      </span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Daftar Petugas Aktif untuk Kelompok Terpilih */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <Icon
                      icon="solar:shield-check-bold"
                      width={15}
                      className="text-emerald-600"
                    />
                    <span>
                      {selectedOfficerGroup === "mobil"
                        ? "Daftar Petugas Aset Mobil (Semua Kendaraan 3020102003)"
                        : "Daftar Petugas Aset Umum (Genset, AC, dll.)"}
                    </span>
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-400 font-mono">
                    {activeGroupOfficers.length} Petugas
                  </span>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                  <div className="divide-y divide-slate-100">
                    {activeGroupOfficers.length === 0 ? (
                      <div className="p-6 text-center text-slate-400">
                        {selectedOfficerGroup === "mobil"
                          ? "Belum ada petugas khusus aset mobil yang didaftarkan."
                          : "Belum ada petugas aset umum yang didaftarkan."}
                      </div>
                    ) : (
                      activeGroupOfficers.map((officer, idx) => (
                        <div
                          key={officer.id}
                          className="p-3 sm:px-4 sm:py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 font-bold text-indigo-700 text-xs shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <span className="font-bold text-slate-900 text-xs block truncate">
                                {officer.name}
                              </span>
                              <div className="flex items-center gap-1.5 mt-0.5 text-[9px] text-slate-400 flex-wrap">
                                <span
                                  className={`px-1.5 py-0.2 rounded font-semibold border ${
                                    selectedOfficerGroup === "mobil"
                                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                      : "bg-indigo-50 border-indigo-200 text-indigo-700"
                                  }`}
                                >
                                  {selectedOfficerGroup === "mobil"
                                    ? "Semua Aset Mobil (3020102003)"
                                    : "Semua Aset Umum (Genset, AC, dll.)"}
                                </span>
                                <span>&bull;</span>
                                <span>Ditunjuk oleh: {officer.added_by_name}</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onDeleteOfficer(officer.id, officer.name)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition shrink-0"
                            title="Cabut kewenangan teknisi ini"
                          >
                            <Icon
                              icon="solar:trash-bin-trash-bold"
                              width={13}
                            />
                            <span>Cabut Akses</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Modal */}
        <div className="shrink-0 border-t border-slate-100 bg-slate-50/50 p-3 text-right">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
          >
            Selesai / Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
