"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@iconify/react";
import api from "@/utils/api";
import { defaultReportPeriod } from "../laporan/reportPeriod";
import { EfisiensiIkskTable, EfisiensiKegiatanTable } from "./EfisiensiTables";
import {
  EFISIENSI_STATUS_BADGE,
  EFISIENSI_STATUS_LABEL,
  countEfisiensiStatus,
  type EfisiensiStatus,
  type EfisiensiSummary,
  type TabelEfisiensiResponse,
} from "./efisiensiTypes";

const baseUrl =
  process.env.NEXT_PUBLIC_BACKEND_URL_SIPROVAL || "http://localhost:8000";

const PAGE_PATH = "/siproval/tu/tabel-efisiensi";
const EXPORT_PAGE_PATH = "/siproval/tu/laporan-evaluasi";
const PAGE_DESCRIPTION =
  "Monitoring efisiensi penggunaan anggaran berdasarkan capaian output dan realisasi input kegiatan.";
const QUARTER_KEY_PATTERN = /^TW[1-4]$/;
const STATUS_ORDER = Object.keys(EFISIENSI_STATUS_LABEL) as EfisiensiStatus[];
const INDONESIA_ZONE_BY_OFFSET: Record<string, string> = {
  "+07:00": "WIB",
  "+08:00": "WITA",
  "+09:00": "WIT",
};

/** Waktu hitung dari backend (sudah dalam zona waktu bisnis) ditampilkan apa adanya, tanpa konversi zona browser. */
function formatGeneratedAt(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.exec(iso || "");
  if (!match) return iso || "-";
  const [, y, mo, d, h, mi, offset] = match;
  const wallClock = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi)));
  const text = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(wallClock);
  const zone = offset === "Z" ? "UTC" : INDONESIA_ZONE_BY_OFFSET[offset] || `UTC${offset}`;
  return `${text} ${zone}`;
}

function errorMessage(err: unknown): string {
  if (typeof err === "object" && err !== null && "response" in err) {
    const message = (err as { response?: { data?: { message?: unknown } } }).response?.data?.message;
    if (typeof message === "string" && message.trim() !== "") return message;
  }
  if (err instanceof Error && err.message) return err.message;
  return "Gagal memuat Tabel Efisiensi. Periksa koneksi lalu coba lagi.";
}

function readInitialPeriod(params: { get(name: string): string | null } | null): { year: number; quarter: string } {
  const fallback = defaultReportPeriod();
  const yearParam = Number(params?.get("year"));
  const quarterParam = (params?.get("quarter") || "").toUpperCase();
  return {
    year: Number.isInteger(yearParam) && yearParam > 0 ? yearParam : fallback.year,
    quarter: QUARTER_KEY_PATTERN.test(quarterParam) ? quarterParam : fallback.quarter,
  };
}

function StatusBadge({ summary }: { summary: EfisiensiSummary }) {
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${EFISIENSI_STATUS_BADGE[summary.status]}`}>
      {summary.cells.kesimpulan}
    </span>
  );
}

function SummaryCard({
  title,
  unitLabel,
  total,
  rows,
}: {
  title: string;
  unitLabel: string;
  total: EfisiensiSummary;
  rows: ReadonlyArray<{ status: EfisiensiStatus }>;
}) {
  const counts = countEfisiensiStatus(rows);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="text-xs text-slate-500">
            {rows.length} {unitLabel}
          </p>
        </div>
        <StatusBadge summary={total} />
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          { label: "IE", value: total.cells.ie },
          { label: "TE", value: total.cells.te },
          { label: "Capaian TE", value: total.cells.capaian_te },
        ].map((item) => (
          <div key={item.label} className="rounded-lg bg-slate-50 px-2 py-2">
            <dt className="text-[11px] font-medium text-slate-500">{item.label} (total)</dt>
            <dd className="text-base font-bold text-[#014083]">{item.value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 flex flex-wrap gap-1.5 text-xs">
        {STATUS_ORDER.filter((status) => counts[status] > 0).map((status) => (
          <li key={status} className={`rounded-md border px-2 py-0.5 ${EFISIENSI_STATUS_BADGE[status]}`}>
            {EFISIENSI_STATUS_LABEL[status]}: <span className="font-semibold">{counts[status]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyTableNotice({ text }: { text: string }) {
  return (
    <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
      {text}
    </p>
  );
}

/** Isi halaman setelah data termuat: validasi, sumber data, ringkasan, dan kedua tabel. Teks sel apa adanya dari backend. */
export function TabelEfisiensiResult({ data }: { data: TabelEfisiensiResponse }) {
  const efisiensi = data.efisiensi;
  const ikskRows = efisiensi.iksk.groups.flatMap((group) => group.rows);
  const hasKegiatan = efisiensi.kegiatan.rows.length > 0;
  const hasIksk = ikskRows.length > 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Validasi & sumber data */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Icon icon="solar:shield-check-bold" className="h-4 w-4 text-[#014083]" />
            Validasi data
          </p>
          {efisiensi.warnings.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 rounded-lg border border-amber-200 bg-amber-50 py-2 pl-7 pr-3 text-xs text-amber-900">
              {efisiensi.warnings.map((warning, idx) => (
                <li key={idx}>{warning}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              Tidak ada peringatan sumber data untuk periode ini.
            </p>
          )}
          <p className="mt-2 text-xs text-slate-500">
            Sesuai pola Excel TE: output atau anggaran yang belum ada dihitung 0% (IE 0, Capaian TE 75%).
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Icon icon="solar:database-bold" className="h-4 w-4 text-[#014083]" />
            Sumber data
          </p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-slate-500">Output per RO</dt>
            <dd className="font-medium text-slate-800">{data.sources.ro_tab ?? "-"} s.d. {data.sources.end_month_label}</dd>
            <dt className="text-slate-500">Output per IKSK</dt>
            <dd className="font-medium text-slate-800">Capaian RAPK s.d. {data.sources.end_month_label}</dd>
            <dt className="text-slate-500">Input (anggaran)</dt>
            <dd className="font-medium text-slate-800">
              {data.sources.budget_tab
                ? `Budget Mapping, tab ${data.sources.budget_tab}`
                : `Budget Mapping (belum ada data ${data.sources.end_month_label})`}
            </dd>
            <dt className="text-slate-500">Target anggaran IKSK</dt>
            <dd className="font-medium text-slate-800">
              {data.sources.iksk_target_tab
                ? `Budget Mapping, tab ${data.sources.iksk_target_tab}`
                : "Pagu DIPA (tab rekap triwulan belum ada)"}
            </dd>
            <dt className="text-slate-500">Dihitung</dt>
            <dd className="font-medium text-slate-800">{formatGeneratedAt(data.generated_at)}</dd>
          </dl>
          {efisiensi.notes.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 border-t border-slate-100 pl-5 pt-2 text-[11px] leading-relaxed text-slate-600">
              {efisiensi.notes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {!hasKegiatan && !hasIksk ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center">
          <Icon icon="solar:folder-with-files-bold" className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">
            Belum ada data efisiensi untuk {data.quarter_label}.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Lengkapi Realisasi RO, Budget Mapping, dan Capaian RAPK periode ini (lihat Validasi data).
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <SummaryCard
              title={efisiensi.kegiatan.title}
              unitLabel="Rincian Output"
              total={efisiensi.kegiatan.total}
              rows={efisiensi.kegiatan.rows}
            />
            <SummaryCard
              title={efisiensi.iksk.title}
              unitLabel="indikator (IKSK)"
              total={efisiensi.iksk.total}
              rows={ikskRows}
            />
          </div>

          <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">{efisiensi.kegiatan.title}</h2>
              <span className="text-xs font-semibold text-slate-500">{efisiensi.periode_label}</span>
            </div>
            {hasKegiatan ? (
              <EfisiensiKegiatanTable data={efisiensi} variant="web" />
            ) : (
              <EmptyTableNotice text="Tabel per RO belum dapat dihitung untuk periode ini (lihat Validasi data)." />
            )}
          </section>

          <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">{efisiensi.iksk.title}</h2>
              <span className="text-xs font-semibold text-slate-500">{efisiensi.periode_label}</span>
            </div>
            {hasIksk ? (
              <EfisiensiIkskTable data={efisiensi} variant="web" />
            ) : (
              <EmptyTableNotice text="Tabel per indikator belum dapat dihitung untuk periode ini (lihat Validasi data)." />
            )}
          </section>

          <p className="text-xs text-slate-500">
            T = target, R = realisasi, IE = indeks efisiensi, TE = tingkat efisiensi.
          </p>
        </>
      )}
    </div>
  );
}

export default function TabelEfisiensiTu() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [initialPeriod] = useState(() => readInitialPeriod(searchParams));

  const [year, setYear] = useState<number>(initialPeriod.year);
  const [quarter, setQuarter] = useState<string>(initialPeriod.quarter);
  const [data, setData] = useState<TabelEfisiensiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const loadData = useCallback(async (targetYear: number, quarterKey: string) => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const res = await api.get(
        `${baseUrl}/api/tu/tabel-efisiensi/${targetYear}?quarter=${encodeURIComponent(quarterKey)}`,
      );
      // Abaikan respons lama jika periode sudah diganti (anti race condition)
      if (requestId !== requestIdRef.current) return;
      const payload = res.data?.data as TabelEfisiensiResponse | undefined;
      if (!payload?.efisiensi) {
        throw new Error("Respons server tidak berisi data Tabel Efisiensi.");
      }
      setData(payload);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setData(null);
      setError(errorMessage(err));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(year, quarter);
  }, [year, quarter, loadData]);

  const changePeriod = (nextYear: number, nextQuarter: string) => {
    setYear(nextYear);
    setQuarter(nextQuarter);
    router.replace(`${PAGE_PATH}?year=${nextYear}&quarter=${nextQuarter}`, { scroll: false });
  };

  const yearOptions = useMemo(() => {
    const years = new Set<number>(data?.available_years ?? []);
    years.add(year);
    return Array.from(years).sort((a, b) => b - a);
  }, [data, year]);

  const quarterOptions = useMemo(
    () =>
      data?.available_quarters?.length
        ? data.available_quarters
        : [{ key: quarter, name: quarter, label: quarter }],
    [data, quarter],
  );

  const periodLabel = data
    ? `${data.quarter_label} · kumulatif s.d. ${data.sources.end_month_label}`
    : `${quarter} ${year}`;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Judul & periode */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/siproval/tu" className="transition hover:text-[#014083]">
              Tata Usaha
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-800">Tabel Efisiensi</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-slate-900">Tabel Efisiensi</h1>
          <p className="mt-1 text-sm text-slate-600">{PAGE_DESCRIPTION}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#014083]/10 px-2.5 py-1 text-xs font-semibold text-[#014083]">
            <Icon icon="solar:calendar-bold" className="h-4 w-4" />
            {periodLabel}
          </p>
        </div>
        <Link
          href={`${EXPORT_PAGE_PATH}?year=${year}&quarter=${quarter}`}
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-[#014083] transition hover:bg-slate-50"
        >
          <Icon icon="solar:printer-bold" className="h-4 w-4" />
          Buka di Eksport Laporan
        </Link>
      </div>

      {/* Filter periode */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-semibold">Tahun anggaran</span>
          <select
            value={year}
            disabled={loading}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => changePeriod(Number(e.target.value), quarter)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-[#014083] focus:outline-none disabled:opacity-60"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-semibold">Triwulan</span>
          <select
            value={quarter}
            disabled={loading}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => changePeriod(year, e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-[#014083] focus:outline-none disabled:opacity-60"
          >
            {quarterOptions.map((q) => (
              <option key={q.key} value={q.key}>
                {q.label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-slate-500">
          Angka dihitung otomatis dari Realisasi RO, Budget Mapping, dan Capaian RAPK; sama dengan Tabel Efisiensi di Eksport Laporan.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-16 text-sm text-slate-500">
          <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[#014083] border-r-transparent" />
          Memuat Tabel Efisiensi...
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-800">
          <p className="font-semibold">Tabel Efisiensi gagal dimuat.</p>
          <p className="mt-1">{error}</p>
          <button
            type="button"
            onClick={() => loadData(year, quarter)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#014083] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#01346b]"
          >
            <Icon icon="solar:refresh-circle-bold" className="h-4 w-4" />
            Coba lagi
          </button>
        </div>
      ) : data ? (
        <TabelEfisiensiResult data={data} />
      ) : null}
    </div>
  );
}
