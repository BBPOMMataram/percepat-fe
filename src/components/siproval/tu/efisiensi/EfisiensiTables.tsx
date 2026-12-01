"use client";

import React from "react";
import {
  EFISIENSI_COLORS,
  EFISIENSI_SUMMARY_KEYS,
  EFISIENSI_VALUE_KEYS,
  type EfisiensiCells,
  type EfisiensiData,
  type EfisiensiSummary,
} from "./efisiensiTypes";

type Props = {
  data: EfisiensiData | null;
  sectionNumber: number;
  sectionTitle: string;
};

const CELL = "border border-black px-2 py-1.5 text-center align-middle";
const HEAD = `${CELL} font-bold`;

function TableHead({ firstLabel }: { firstLabel: string }) {
  return (
    <thead>
      <tr style={{ backgroundColor: EFISIENSI_COLORS.headerHex }}>
        <th rowSpan={2} className={`${HEAD} w-10`}>No</th>
        <th rowSpan={2} className={HEAD}>{firstLabel}</th>
        <th colSpan={3} className={HEAD}>Output</th>
        <th colSpan={3} className={HEAD}>Input (anggaran)</th>
        <th rowSpan={2} className={HEAD}>IE</th>
        <th rowSpan={2} className={HEAD}>TE</th>
        <th rowSpan={2} className={HEAD}>Capaian TE</th>
        <th rowSpan={2} className={HEAD}>Kesimpulan</th>
      </tr>
      <tr style={{ backgroundColor: EFISIENSI_COLORS.headerHex }}>
        {["T", "R", "%", "T", "R", "%"].map((label, idx) => (
          <th key={idx} className={HEAD}>{label}</th>
        ))}
      </tr>
    </thead>
  );
}

function ValueCells({ cells, keys }: { cells: EfisiensiCells; keys: ReadonlyArray<keyof EfisiensiCells> }) {
  return (
    <>
      {keys.map((key) => (
        <td key={key} className={`${CELL} whitespace-nowrap`}>
          {cells[key]}
        </td>
      ))}
    </>
  );
}

/** Baris sasaran / TOTAL: label melebar sampai kolom realisasi output (format laporan resmi). */
function SummaryRow({ label, summary, background }: { label: string; summary: EfisiensiSummary; background: string }) {
  return (
    <tr className="font-bold" style={{ backgroundColor: background }}>
      <td colSpan={4} className={`${CELL} text-left`}>{label}</td>
      <ValueCells cells={summary.cells} keys={EFISIENSI_SUMMARY_KEYS} />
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
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-black text-[11.5px] text-black">
                <TableHead firstLabel="KRO" />
                <tbody>
                  {data.kegiatan.rows.map((row) => (
                    <tr key={`${row.no}-${row.kode}`}>
                      <td className={CELL}>{row.no}</td>
                      <td className={CELL} title={row.nama}>{row.kode}</td>
                      <ValueCells cells={row.cells} keys={EFISIENSI_VALUE_KEYS} />
                    </tr>
                  ))}
                  <SummaryRow label="TOTAL" summary={data.kegiatan.total} background={EFISIENSI_COLORS.totalHex} />
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-2 print:break-before-page">
            <TableTitle title={data.iksk.title} periode={data.periode_label} />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-black text-[11.5px] text-black">
                <TableHead firstLabel="Indikator" />
                <tbody>
                  {data.iksk.groups.map((group) => (
                    <React.Fragment key={group.no}>
                      <SummaryRow label={group.sasaran} summary={group.summary} background={EFISIENSI_COLORS.sasaranHex} />
                      {group.rows.map((row) => (
                        <tr key={row.no}>
                          <td className={CELL}>{row.no}</td>
                          <td className={`${CELL} min-w-[260px] text-left`}>{row.nama}</td>
                          <ValueCells cells={row.cells} keys={EFISIENSI_VALUE_KEYS} />
                        </tr>
                      ))}
                    </React.Fragment>
                  ))}
                  <SummaryRow label="TOTAL" summary={data.iksk.total} background={EFISIENSI_COLORS.totalHex} />
                </tbody>
              </table>
            </div>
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
