"use client";

import React from "react";
import {
  EFISIENSI_COLORS,
  EFISIENSI_STATUS_BADGE,
  EFISIENSI_SUMMARY_KEYS,
  EFISIENSI_VALUE_KEYS,
  type EfisiensiCells,
  type EfisiensiData,
  type EfisiensiRow,
  type EfisiensiStatus,
  type EfisiensiSummary,
} from "./efisiensiTypes";

/**
 * "report": tampilan dokumen resmi (pratinjau Ekspor Laporan TU).
 * "web": tampilan menu Tabel Efisiensi (warna SIPROVAL, kesimpulan berlabel).
 * Struktur kolom & isi sel sama persis; teks sel diambil apa adanya dari backend.
 */
export type EfisiensiTableVariant = "report" | "web";

type TableStyle = {
  table: string;
  cell: string;
  head: string;
  headRowClass: string;
  headRowStyle?: React.CSSProperties;
  sasaranClass: string;
  sasaranStyle?: React.CSSProperties;
  totalClass: string;
  totalStyle?: React.CSSProperties;
  rowClass: string;
};

const REPORT_CELL = "border border-black px-2 py-1.5 text-center align-middle";
const WEB_CELL = "border border-slate-200 px-3 py-2 text-center align-middle";

const TABLE_STYLES: Record<EfisiensiTableVariant, TableStyle> = {
  report: {
    table: "w-full border-collapse border border-black text-[11.5px] text-black",
    cell: REPORT_CELL,
    head: `${REPORT_CELL} font-bold`,
    headRowClass: "",
    headRowStyle: { backgroundColor: EFISIENSI_COLORS.headerHex },
    sasaranClass: "font-bold",
    sasaranStyle: { backgroundColor: EFISIENSI_COLORS.sasaranHex },
    totalClass: "font-bold",
    totalStyle: { backgroundColor: EFISIENSI_COLORS.totalHex },
    rowClass: "",
  },
  web: {
    table: "w-full border-collapse text-sm text-slate-800",
    cell: WEB_CELL,
    head: `${WEB_CELL} font-semibold`,
    headRowClass: "bg-[#014083]/5 text-[#014083]",
    sasaranClass: "bg-slate-100 font-semibold text-slate-900",
    totalClass: "bg-[#014083]/10 font-bold text-slate-900",
    rowClass: "hover:bg-slate-50",
  },
};

function TableHead({ firstLabel, style }: { firstLabel: string; style: TableStyle }) {
  return (
    <thead>
      <tr className={style.headRowClass || undefined} style={style.headRowStyle}>
        <th rowSpan={2} className={`${style.head} w-10`}>No</th>
        <th rowSpan={2} className={style.head}>{firstLabel}</th>
        <th colSpan={3} className={style.head}>Output</th>
        <th colSpan={3} className={style.head}>Input (anggaran)</th>
        <th rowSpan={2} className={style.head}>IE</th>
        <th rowSpan={2} className={style.head}>TE</th>
        <th rowSpan={2} className={style.head}>Capaian TE</th>
        <th rowSpan={2} className={style.head}>Kesimpulan</th>
      </tr>
      <tr className={style.headRowClass || undefined} style={style.headRowStyle}>
        {["T", "R", "%", "T", "R", "%"].map((label, idx) => (
          <th key={idx} className={style.head}>{label}</th>
        ))}
      </tr>
    </thead>
  );
}

function ValueCells({
  cells,
  keys,
  status,
  variant,
  style,
}: {
  cells: EfisiensiCells;
  keys: ReadonlyArray<keyof EfisiensiCells>;
  status: EfisiensiStatus;
  variant: EfisiensiTableVariant;
  style: TableStyle;
}) {
  return (
    <>
      {keys.map((key) => (
        <td key={key} className={`${style.cell} whitespace-nowrap`}>
          {variant === "web" && key === "kesimpulan" ? (
            <span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${EFISIENSI_STATUS_BADGE[status]}`}>
              {cells[key]}
            </span>
          ) : (
            cells[key]
          )}
        </td>
      ))}
    </>
  );
}

/** Baris sasaran / TOTAL: label melebar sampai kolom realisasi output (format laporan resmi). */
function SummaryRow({
  label,
  summary,
  rowClass,
  rowStyle,
  variant,
  style,
}: {
  label: string;
  summary: EfisiensiSummary;
  rowClass: string;
  rowStyle?: React.CSSProperties;
  variant: EfisiensiTableVariant;
  style: TableStyle;
}) {
  return (
    <tr className={rowClass} style={rowStyle}>
      <td colSpan={4} className={`${style.cell} text-left`}>{label}</td>
      <ValueCells cells={summary.cells} keys={EFISIENSI_SUMMARY_KEYS} status={summary.status} variant={variant} style={style} />
    </tr>
  );
}

function TableTitle({ title, periode }: { title: string; periode: string }) {
  return (
    <div className="text-center leading-snug text-black">
      <p className="text-[13px] font-bold uppercase">{title}</p>
      <p className="text-[12px] font-bold">{periode}</p>
    </div>
  );
}

/** Tabel Efisiensi Kegiatan (per RO). */
export function EfisiensiKegiatanTable({
  data,
  variant = "report",
}: {
  data: EfisiensiData;
  variant?: EfisiensiTableVariant;
}) {
  const style = TABLE_STYLES[variant];
  return (
    <div className="overflow-x-auto">
      <table className={style.table}>
        <TableHead firstLabel="KRO" style={style} />
        <tbody>
          {data.kegiatan.rows.map((row: EfisiensiRow) => (
            <tr key={`${row.no}-${row.kode}`} className={style.rowClass || undefined}>
              <td className={style.cell}>{row.no}</td>
              {variant === "web" ? (
                <td className={`${style.cell} min-w-[220px] text-left`}>
                  <span className="block font-semibold text-slate-900">{row.kode}</span>
                  {row.nama && row.nama !== row.kode && (
                    <span className="block text-xs text-slate-500">{row.nama}</span>
                  )}
                </td>
              ) : (
                <td className={style.cell} title={row.nama}>{row.kode}</td>
              )}
              <ValueCells cells={row.cells} keys={EFISIENSI_VALUE_KEYS} status={row.status} variant={variant} style={style} />
            </tr>
          ))}
          <SummaryRow
            label="TOTAL"
            summary={data.kegiatan.total}
            rowClass={style.totalClass}
            rowStyle={style.totalStyle}
            variant={variant}
            style={style}
          />
        </tbody>
      </table>
    </div>
  );
}

/** Tabel Efisiensi Indikator Kinerja (per IKSK, dikelompokkan per sasaran kegiatan). */
export function EfisiensiIkskTable({
  data,
  variant = "report",
}: {
  data: EfisiensiData;
  variant?: EfisiensiTableVariant;
}) {
  const style = TABLE_STYLES[variant];
  return (
    <div className="overflow-x-auto">
      <table className={style.table}>
        <TableHead firstLabel="Indikator" style={style} />
        <tbody>
          {data.iksk.groups.map((group) => (
            <React.Fragment key={group.no}>
              <SummaryRow
                label={group.sasaran}
                summary={group.summary}
                rowClass={style.sasaranClass}
                rowStyle={style.sasaranStyle}
                variant={variant}
                style={style}
              />
              {group.rows.map((row) => (
                <tr key={row.no} className={style.rowClass || undefined}>
                  <td className={style.cell}>{row.no}</td>
                  <td className={`${style.cell} min-w-[260px] text-left`}>{row.nama}</td>
                  <ValueCells cells={row.cells} keys={EFISIENSI_VALUE_KEYS} status={row.status} variant={variant} style={style} />
                </tr>
              ))}
            </React.Fragment>
          ))}
          <SummaryRow
            label="TOTAL"
            summary={data.iksk.total}
            rowClass={style.totalClass}
            rowStyle={style.totalStyle}
            variant={variant}
            style={style}
          />
        </tbody>
      </table>
    </div>
  );
}

type Props = {
  data: EfisiensiData | null;
  sectionNumber: number;
  sectionTitle: string;
};

/** Pratinjau Tabel Efisiensi Kegiatan (per RO) dan Indikator Kinerja (per IKSK). Angka apa adanya dari backend. */
export default function EfisiensiTables({ data, sectionNumber, sectionTitle }: Props) {
  return (
    <div className="mt-16 pt-8 border-t-2 border-dashed border-slate-300 print:border-none print:pt-0 print:break-before-page space-y-5">
      <div className="grid grid-cols-[28px_1fr] text-xs sm:text-[13.5px] leading-snug text-black">
        <span>{sectionNumber}.</span>
        <p className="font-normal">{sectionTitle}</p>
      </div>

      {!data ? (
        <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
          Data Tabel Efisiensi belum tersedia.
        </p>
      ) : (
        <>
          {data.warnings.length > 0 && (
            <ul className="print:hidden list-disc space-y-1 rounded-xl border border-amber-200 bg-amber-50 py-3 pl-8 pr-4 text-xs text-amber-900">
              {data.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          )}

          <div className="space-y-2">
            <TableTitle title={data.kegiatan.title} periode={data.periode_label} />
            <EfisiensiKegiatanTable data={data} />
          </div>

          <div className="space-y-2 print:break-before-page">
            <TableTitle title={data.iksk.title} periode={data.periode_label} />
            <EfisiensiIkskTable data={data} />
          </div>

          {data.notes.length > 0 && (
            <div className="print:hidden rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[11px] leading-relaxed text-slate-600">
              <p className="mb-1 font-semibold text-slate-700">Keterangan (tidak ikut dicetak)</p>
              <ul className="list-disc space-y-0.5 pl-5">
                {data.notes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
