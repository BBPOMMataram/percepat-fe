"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { Icon } from "@iconify/react";
import api from "@/utils/api";

const baseUrl = process.env.NEXT_PUBLIC_BACKEND_URL_SIPROVAL || "http://localhost:8006";

const MONTHS = [
  "JANUARI",
  "FEBRUARI",
  "MARET",
  "APRIL",
  "MEI",
  "JUNI",
  "JULI",
  "AGUSTUS",
  "SEPTEMBER",
  "OKTOBER",
  "NOVEMBER",
  "DESEMBER",
];

/** Zona waktu aplikasi (WITA) untuk menentukan bulan berjalan */
const APP_TIME_ZONE = "Asia/Makassar";

interface ArahanRecord {
  row_number: number;
  iksk_id: number;
  no: number;
  sasaran: string;
  indikator: string;
  iksk_name: string;
  month: string;
  target_tahunan: string;
  target_bulan: string;
  realisasi_bulan: string;
  capaian_persen: number;
  status_capaian: "tercapai" | "belum";
  kendala: string;
  rtl: string;
  arahan_pimpinan: string;
  has_arahan: boolean;
  pemberi_arahan: string;
  sheet_row_url?: string;
}

interface UserIksk {
  id: number;
  name: string;
}

type ViewMode = "arahan" | "semua";

type MonthStatus = "tercapai" | "bawah" | "kosong" | "belum_periode";

const STATUS_STYLE: Record<MonthStatus, { label: string; className: string }> = {
  tercapai: { label: "Tercapai", className: "bg-emerald-100 text-emerald-800" },
  bawah: { label: "Di bawah target", className: "bg-amber-100 text-amber-800" },
  kosong: { label: "Belum ada realisasi", className: "bg-slate-100 text-slate-600" },
  belum_periode: { label: "Belum periode", className: "bg-slate-100 text-slate-500" },
};

const monthIndex = (month: string): number => MONTHS.indexOf(String(month || "").toUpperCase());

const monthLabel = (month: string): string => {
  const m = String(month || "").trim().toLowerCase();
  return m ? m.charAt(0).toUpperCase() + m.slice(1) : "-";
};

/** Bulan berjalan (0-11) menurut WITA */
const currentMonthIndex = (): number => {
  const month = new Intl.DateTimeFormat("en-US", { timeZone: APP_TIME_ZONE, month: "numeric" }).format(
    new Date(),
  );
  return Number(month) - 1;
};

/** Nilai sel rekap yang belum berisi data: kosong, "-", tanda kutip kosong, atau galat rumus (#DIV/0!, #N/A) */
const cleanValue = (value: unknown): string | null => {
  const text = String(value ?? "")
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .trim();
  if (!text || text === "-" || text.startsWith("#")) return null;
  return text;
};

/** Terima koma maupun titik desimal (rekap berisi keduanya); titik ribuan hanya bila ada koma desimal */
const parseNumber = (text: string): number | null => {
  const normalized = text.includes(",") && text.includes(".")
    ? text.replace(/\./g, "").replace(",", ".")
    : text.replace(",", ".");
  const num = Number(normalized.replace(/%$/, ""));
  return Number.isFinite(num) ? num : null;
};

/** Angka format Indonesia (koma desimal, maks. 2 angka di belakang koma); teks non-angka apa adanya */
const formatValue = (value: unknown, suffix = ""): string => {
  const text = cleanValue(value);
  if (text === null) return "Belum diisi";
  const num = parseNumber(text);
  return num === null
    ? text
    : `${num.toLocaleString("id-ID", { maximumFractionDigits: 2 })}${suffix}`;
};

const monthStatus = (item: ArahanRecord, nowIndex: number): MonthStatus => {
  if (monthIndex(item.month) > nowIndex) return "belum_periode";
  const realisasi = cleanValue(item.realisasi_bulan);
  const capaian = Number(item.capaian_persen) || 0;
  if (realisasi === null || (parseNumber(realisasi) === 0 && capaian === 0)) return "kosong";
  return capaian >= 100 ? "tercapai" : "bawah";
};

const hasText = (value: string | null | undefined): boolean => cleanValue(value) !== null;

export default function ArahanPimpinanKatim() {
  const { user } = useSelector((state: RootState) => state.auth);
  const searchParams = useSearchParams();

  const initialIksk = searchParams?.get("iksk_id");
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");
  const [selectedIkskId, setSelectedIkskId] = useState<string>(initialIksk || "");
  const [viewMode, setViewMode] = useState<ViewMode>("arahan");
  const [userIksks, setUserIksks] = useState<UserIksk[]>([]);
  const [arahanList, setArahanList] = useState<ArahanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dataNote, setDataNote] = useState<string | null>(null);

  const fetchArahan = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const queryParams = new URLSearchParams();
      if (user?.id) queryParams.set("user_id", String(user.id));
      if (selectedMonth && selectedMonth !== "ALL") queryParams.set("month", selectedMonth);
      if (selectedIkskId) queryParams.set("iksk_id", selectedIkskId);

      const res = await api.get(
        `${baseUrl}/api/katim/arahan-pimpinan?${queryParams.toString()}`
      );

      if (res.data?.status === "success" && res.data?.data) {
        setUserIksks(res.data.data.iksks || []);
        setArahanList(res.data.data.arahan_list || []);
        setDataNote(res.data.data.googleSheetError || null);
      }
    } catch (err: any) {
      console.error("Gagal memuat arahan pimpinan:", err);
      setErrorMsg(
        err.response?.data?.message ||
          "Gagal memuat daftar arahan pimpinan dari server Siproval."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.id) {
      fetchArahan();
    }
  }, [user?.id, selectedMonth, selectedIkskId]);

  const nowIndex = currentMonthIndex();

  // Ringkasan
  const withArahan = arahanList.filter((a) => a.has_arahan);
  const latestArahanMonth = withArahan.reduce<number>(
    (latest, a) => Math.max(latest, monthIndex(a.month)),
    -1,
  );
  const latestArahanCount = withArahan.filter((a) => monthIndex(a.month) === latestArahanMonth).length;

  // Kelompok per IKSK; bulan terbaru di atas
  const groups = useMemo(() => {
    const byIksk = new Map<number, ArahanRecord[]>();
    for (const item of arahanList) {
      const list = byIksk.get(item.iksk_id) ?? [];
      list.push(item);
      byIksk.set(item.iksk_id, list);
    }
    return [...byIksk.entries()]
      .sort(([a], [b]) => a - b)
      .map(([ikskId, items]) => {
        const sorted = [...items].sort((a, b) => monthIndex(b.month) - monthIndex(a.month));
        const lastFilled = sorted.find((i) => {
          const status = monthStatus(i, nowIndex);
          return status === "tercapai" || status === "bawah";
        });
        return {
          ikskId,
          indikator: sorted[0]?.indikator || sorted[0]?.iksk_name || "",
          sasaran: sorted[0]?.sasaran || "",
          items: sorted,
          arahanCount: sorted.filter((i) => i.has_arahan).length,
          lastFilled,
        };
      });
  }, [arahanList, nowIndex]);

  const belowTargetIksks = groups.filter(
    (g) => g.lastFilled && monthStatus(g.lastFilled, nowIndex) === "bawah",
  );
  const visibleGroups =
    viewMode === "arahan" ? groups.filter((g) => g.arahanCount > 0) : groups;
  const groupsWithoutArahan = groups.filter((g) => g.arahanCount === 0);

  const kpis = [
    {
      title: "Arahan diterima",
      value: String(withArahan.length),
      unit: "arahan",
      note: `untuk ${groups.length || userIksks.length} IKSK Anda`,
      valueClass: "text-[#004281]",
    },
    {
      title: "Arahan terbaru",
      value: latestArahanMonth >= 0 ? monthLabel(MONTHS[latestArahanMonth]) : "-",
      unit: "",
      note: latestArahanMonth >= 0 ? `${latestArahanCount} arahan di bulan itu` : "Belum ada arahan",
      valueClass: "text-slate-900",
    },
    {
      title: "IKSK di bawah target",
      value: String(belowTargetIksks.length),
      unit: "IKSK",
      note: belowTargetIksks.length
        ? `IKSK ${belowTargetIksks.map((g) => g.ikskId).join(", ")} (bulan terakhir terisi)`
        : "Bulan terakhir terisi sudah mencapai target",
      valueClass: belowTargetIksks.length ? "text-amber-700" : "text-emerald-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Page */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Arahan Pimpinan untuk IKSK Anda
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Arahan dan evaluasi Kepala Balai atas capaian RHPK serta kendala yang Anda laporkan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/siproval/katim/entry-data-rhpk"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            title="Buka lembar pengisian indikator IKSK Anda"
          >
            <span>Form Pengisian IKSK</span>
          </Link>
          <button
            type="button"
            onClick={fetchArahan}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#005baa] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#004281] disabled:opacity-50"
          >
            <Icon
              icon="solar:refresh-line-duotone"
              width={15}
              className={loading ? "animate-spin" : ""}
            />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {kpis.map((kpi) => (
          <div key={kpi.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="text-xs font-semibold text-slate-500">{kpi.title}</span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className={`text-3xl font-extrabold ${kpi.valueClass}`}>{kpi.value}</span>
              {kpi.unit && <span className="text-xs text-slate-500">{kpi.unit}</span>}
            </div>
            <p className="mt-1 text-[11px] text-slate-400">{kpi.note}</p>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">Tampilkan</label>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                { mode: "arahan", label: "Yang ada arahan" },
                { mode: "semua", label: "Semua bulan" },
              ] as { mode: ViewMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.mode}
                type="button"
                onClick={() => setViewMode(opt.mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === opt.mode
                    ? "bg-white text-[#004281] shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Periode Bulan
          </label>
          <select
            value={selectedMonth}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSelectedMonth(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition focus:border-[#005baa] focus:bg-white focus:outline-none"
          >
            <option value="ALL">Semua Bulan (Januari - Desember)</option>
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Pilih IKSK / Indikator
          </label>
          <select
            value={selectedIkskId}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSelectedIkskId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition focus:border-[#005baa] focus:bg-white focus:outline-none"
          >
            <option value="">Semua IKSK Ditugaskan ({userIksks.length})</option>
            {userIksks.map((i) => (
              <option key={i.id} value={i.id}>
                IKSK {i.id}: {i.name.length > 60 ? `${i.name.substring(0, 60)}...` : i.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error alert */}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          <Icon icon="solar:danger-triangle-bold" width={18} className="text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Daftar per IKSK */}
      <div className="space-y-4">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-3 border-solid border-[#005baa] border-r-transparent" />
            <p className="mt-3 text-xs font-medium text-slate-500">
              Memuat data arahan pimpinan...
            </p>
          </div>
        ) : arahanList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm">
            <h3 className="text-sm font-bold text-slate-700">
              Tidak Ada Data Indikator Ditemukan
            </h3>
            <p className="mt-1 text-xs text-slate-400 max-w-md mx-auto">
              {dataNote ||
                "Tidak ada data IKSK terhubung dengan akun Anda pada kriteria filter yang dipilih. Pastikan akun Ketua Tim Anda sudah dipetakan dengan IKSK di sistem."}
            </p>
          </div>
        ) : visibleGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
            <h3 className="text-sm font-bold text-slate-700">Belum ada arahan untuk pilihan ini</h3>
            <p className="mt-1 text-xs text-slate-400">
              Kepala Balai belum memberi arahan pada periode dan IKSK yang dipilih.
            </p>
            <button
              type="button"
              onClick={() => setViewMode("semua")}
              className="mt-4 inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Lihat capaian semua bulan
            </button>
          </div>
        ) : (
          visibleGroups.map((group) => {
            const items =
              viewMode === "arahan" ? group.items.filter((i) => i.has_arahan) : group.items;

            return (
              <section
                key={group.ikskId}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                {/* Kepala IKSK: nama indikator cukup sekali */}
                <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg bg-[#005baa] px-1.5 text-xs font-bold text-white">
                      {group.ikskId}
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        IKSK {group.ikskId}: {group.indikator}
                      </h2>
                      {group.sasaran && (
                        <p className="mt-0.5 text-[11px] text-slate-500">{group.sasaran}</p>
                      )}
                      <p className="mt-1 text-[11px] font-semibold text-[#004281]">
                        {group.arahanCount > 0 ? `${group.arahanCount} arahan` : "Belum ada arahan"}
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/siproval/katim/entry-data-rhpk?iksk_id=${group.ikskId}`}
                    className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                    title="Buka form input IKSK ini"
                  >
                    <span>Input di RHPK</span>
                  </Link>
                </div>

                {/* Bulan, terbaru di atas */}
                <ul className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const statusKey = monthStatus(item, nowIndex);
                    const status = STATUS_STYLE[statusKey];
                    const hasResult = statusKey === "tercapai" || statusKey === "bawah";
                    const hasNotes = hasText(item.kendala) || hasText(item.rtl);

                    return (
                      <li key={`${item.iksk_id}-${item.month}`} className="space-y-3 p-4">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          <span className="text-sm font-bold text-slate-900">
                            {monthLabel(item.month)}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${status.className}`}
                          >
                            {status.label}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {hasResult && (
                              <>
                                Capaian{" "}
                                <b className="text-slate-800">{formatValue(item.capaian_persen, "%")}</b>
                                {" · "}
                              </>
                            )}
                            Target <b className="text-slate-800">{formatValue(item.target_bulan)}</b>
                            {hasResult && (
                              <>
                                {" · "}Realisasi{" "}
                                <b className="text-slate-800">{formatValue(item.realisasi_bulan)}</b>
                              </>
                            )}
                          </span>
                        </div>

                        {item.has_arahan ? (
                          <div className="rounded-xl border-l-4 border-[#005baa] bg-blue-50/60 px-4 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-[#004281]">Arahan Pimpinan</span>
                              {item.pemberi_arahan && (
                                <span className="font-medium text-slate-500">{item.pemberi_arahan}</span>
                              )}
                            </div>
                            <p className="mt-1 text-sm font-medium leading-relaxed text-slate-900">
                              {item.arahan_pimpinan}
                            </p>
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-400">Belum ada arahan untuk bulan ini.</p>
                        )}

                        {hasNotes && (
                          <details className="group rounded-xl border border-slate-200 bg-white">
                            <summary className="cursor-pointer list-none px-3.5 py-2 text-[11px] font-semibold text-slate-600 hover:text-slate-900">
                              <span className="group-open:hidden">Lihat kendala &amp; RTL yang dilaporkan</span>
                              <span className="hidden group-open:inline">Tutup kendala &amp; RTL</span>
                            </summary>
                            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 p-3.5 sm:grid-cols-2">
                              <div>
                                <span className="text-xs font-bold text-slate-700">Kendala</span>
                                <p className="mt-1 whitespace-pre-line text-xs text-slate-600">
                                  {cleanValue(item.kendala) ?? "Tidak ada kendala dicatat."}
                                </p>
                              </div>
                              <div>
                                <span className="text-xs font-bold text-slate-700">
                                  Rencana Tindak Lanjut (RTL)
                                </span>
                                <p className="mt-1 whitespace-pre-line text-xs text-slate-600">
                                  {cleanValue(item.rtl) ?? "Tidak ada RTL dicatat."}
                                </p>
                              </div>
                            </div>
                          </details>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}

        {!loading && viewMode === "arahan" && visibleGroups.length > 0 && groupsWithoutArahan.length > 0 && (
          <p className="text-center text-[11px] text-slate-400">
            IKSK {groupsWithoutArahan.map((g) => g.ikskId).join(", ")} belum mendapat arahan.{" "}
            <button
              type="button"
              onClick={() => setViewMode("semua")}
              className="font-semibold text-[#005baa] hover:underline"
            >
              Lihat semua bulan
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
