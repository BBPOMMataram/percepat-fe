"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import api from "@/utils/api";
import { DEFAULT_BASE_URL } from "../katim/table/constants/tableConstants";
import SimetrisNkoDashboard, { KerangkaKerjaLogisRow } from "../dashboard/SimetrisNkoDashboard";
import IkskMonitoringSection, {
  IKSK_MONTHS,
  IKSK_RINCIAN_TABLE_VISIBLE,
  IkskFilter,
} from "../dashboard/IkskMonitoringSection";

/**
 * Dashboard PIC / Admin SIPROVAL. Isinya sama dengan Dashboard TU & Katim (capaian IKSK, NKO, anggaran,
 * Kerangka Kerja Logis), ditambah kolom aksi di Kerangka Kerja Logis:
 *  - ikon pensil: IKSK ampuan PIC ini (pic_iksks), dibuka untuk diubah;
 *  - ikon mata: IKSK yang diampu PIC lain, dibuka lihat-saja.
 * Hak ubah tetap ditegakkan server; ikon di sini hanya petunjuk.
 */

const BANNER_BUTTON_BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs transition active:scale-95";
const BANNER_BUTTON_PRIMARY = `${BANNER_BUTTON_BASE} bg-white font-bold text-[#005baa] shadow-sm hover:bg-blue-50`;
const BANNER_BUTTON_WARNING = `${BANNER_BUTTON_BASE} bg-amber-500 font-bold text-slate-900 shadow-sm hover:bg-amber-400`;
const BANNER_BUTTON_GHOST = `${BANNER_BUTTON_BASE} bg-white/15 font-semibold text-white backdrop-blur-sm hover:bg-white/25`;

const ENTRY_DATA_URL = "/siproval/admin/entry-data-rhpk";

type PicScopeIksk = { id: number; nomor: number; can_write: boolean; pic_names: string[] };
type PicScope = { year: number; restricted: boolean; iksks: PicScopeIksk[] };

export default function DashboardPic() {
  const currentYear = new Date().getFullYear();
  const { user } = useSelector((state: RootState) => state.auth);
  const userName = user?.name || user?.call_name || "PIC SIPROVAL";

  const [selectedMonth, setSelectedMonth] = useState<string>(IKSK_MONTHS[new Date().getMonth()]);
  const [counts, setCounts] = useState({ total: 0, tercapai: 0, belum: 0 });
  const [filterRequest, setFilterRequest] = useState<{ filter: IkskFilter; nonce: number } | null>(null);
  const handleCounts = useCallback(
    (c: { total: number; tercapai: number; belum: number }) => setCounts(c),
    []
  );

  // IKSK ampuan PIC ini (pic_iksks) untuk tahun berjalan
  const [scope, setScope] = useState<PicScope | null>(null);
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    api
      .get(`${DEFAULT_BASE_URL}/api/siproval/pic-scope?year=${currentYear}`)
      .then((res) => {
        if (!cancelled) setScope(res.data?.data || null);
      })
      .catch(() => {
        if (!cancelled) setScope(null); // tanpa data: ikon mengikuti server saat dokumen dibuka
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, currentYear]);

  const ikskByNomor = useMemo(() => {
    const map = new Map<number, PicScopeIksk>();
    (scope?.iksks || []).forEach((i) => map.set(i.nomor, i));
    return map;
  }, [scope]);

  const ownedCount = useMemo(
    () => (scope?.restricted ? scope.iksks.filter((i) => i.can_write).length : null),
    [scope]
  );

  const renderIkskAction = (row: KerangkaKerjaLogisRow) => {
    const iksk = ikskByNomor.get(Number(row.no));
    const ikskId = iksk?.id ?? Number(row.no);
    // Belum ada data pemetaan: anggap bisa diubah (server tetap memeriksa saat menyimpan)
    const canWrite = iksk ? iksk.can_write : true;
    const owners = iksk?.pic_names?.length ? iksk.pic_names.join(", ") : "PIC lain";
    const label = canWrite ? `Buka & ubah IKSK ${row.no}` : `Lihat IKSK ${row.no} (diampu ${owners})`;

    return (
      <Link
        href={`${ENTRY_DATA_URL}?iksk_id=${ikskId}`}
        title={label}
        aria-label={label}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
          canWrite
            ? "border-[#005baa] bg-[#005baa] text-white hover:bg-[#004b8d]"
            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
        }`}
      >
        <Icon icon={canWrite ? "solar:pen-bold" : "solar:eye-bold"} className="text-base" />
      </Link>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5 lg:space-y-6">
      {/* Welcome banner (tata letak sama dengan Dashboard TU & Katim) */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#003d73] via-[#005baa] to-[#00a651] p-4 sm:p-5 lg:p-6 text-white shadow-md">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                PIC / Admin SIPROVAL
              </span>
              <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm">
                {ownedCount !== null
                  ? `${ownedCount} IKSK ampuan Anda · ${currentYear}`
                  : `Seluruh IKSK · ${currentYear}`}
              </span>
            </div>

            <h1 className="mt-2 text-xl font-bold lg:text-2xl text-white tracking-tight">
              Selamat Datang, {userName}
            </h1>
            <p className="mt-1 text-xs sm:text-[13px] text-blue-100/90 leading-relaxed">
              Pantau capaian indikator kinerja (IKSK), NKO, serta pagu &amp; realisasi anggaran tahun {currentYear}.
              Di tabel Kerangka Kerja Logis, ikon pensil membuka IKSK ampuan Anda untuk diubah dan ikon mata membuka
              IKSK lain untuk dilihat.
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-col xl:flex-row items-stretch sm:items-center lg:items-end xl:items-center gap-2 sm:gap-2.5 shrink-0">
            <Link href={ENTRY_DATA_URL} className={BANNER_BUTTON_PRIMARY}>
              <span>Entry Data RHPK</span>
            </Link>
            {IKSK_RINCIAN_TABLE_VISIBLE && (
              <button
                type="button"
                onClick={() => setFilterRequest({ filter: "belum", nonce: Date.now() })}
                className={BANNER_BUTTON_WARNING}
              >
                <span>IKSK Belum Tercapai ({counts.belum})</span>
              </button>
            )}
            <Link href="/siproval/admin/kelola-iksk" className={BANNER_BUTTON_GHOST}>
              <span>Kelola IKSK</span>
            </Link>
            <Link href="/siproval/admin/permission" className={BANNER_BUTTON_GHOST}>
              <span>Kunci Bulan</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Monitoring capaian IKSK (komponen bersama Dashboard Katim & TU) */}
      <IkskMonitoringSection
        apiPath="/api/tu/form-catatan"
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        rhpkHref={(id) => `${ENTRY_DATA_URL}?iksk_id=${id}`}
        rhpkActionLabel="Buka IKSK"
        filterRequest={filterRequest}
        onCountsChange={handleCounts}
        middle={
          <SimetrisNkoDashboard
            initialYear={currentYear}
            selectedMonth={selectedMonth}
            onMonthChange={setSelectedMonth}
            hideMonthSelector={true}
            hideTopBar={true}
            renderRowAction={renderIkskAction}
            rowActionLabel="AKSI"
          />
        }
      />
    </div>
  );
}
