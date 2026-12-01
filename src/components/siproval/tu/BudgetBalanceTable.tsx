"use client";

/**
 * Tabel perbandingan: total Pagu & Realisasi seluruh kegiatan (RO) vs total Target & Realisasi seluruh IKSK.
 * Dipakai di editor Budget Mapping bulanan dan di Rekapitulasi Anggaran agar tampilannya sama.
 */

export type BudgetBalanceIssue = {
  code: string;
  type: "belum_dipetakan" | "kurang_dari_100" | "lebih_dari_100";
  total_percent: number;
};

type Props = {
  totalPaguRo: number;
  totalPaguIksk: number;
  totalRealisasiRo: number;
  totalRealisasiIksk: number;
  issues?: BudgetBalanceIssue[];
};

const ISSUE_LABEL: Record<BudgetBalanceIssue["type"], string> = {
  belum_dipetakan: "belum punya persentase IKSK",
  kurang_dari_100: "total persentasenya kurang dari 100%",
  lebih_dari_100: "total persentasenya lebih dari 100%",
};

function rupiah(num: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(num) ? num : 0);
}

/** Selisih di bawah 1 sen dianggap nol (sisa pembagian angka desimal di browser). */
const isZero = (value: number) => Math.abs(value) < 0.005;

export default function BudgetBalanceTable({
  totalPaguRo,
  totalPaguIksk,
  totalRealisasiRo,
  totalRealisasiIksk,
  issues = [],
}: Props) {
  const rows = [
    { label: "Pagu", ro: totalPaguRo, iksk: totalPaguIksk, ikskLabel: "Target" },
    { label: "Realisasi", ro: totalRealisasiRo, iksk: totalRealisasiIksk, ikskLabel: "Realisasi" },
  ];
  const balanced = rows.every((r) => isZero(r.ro - r.iksk));

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
            <th className="px-4 py-2.5 font-semibold">Perbandingan total</th>
            <th className="px-4 py-2.5 text-right font-semibold">Seluruh kegiatan</th>
            <th className="px-4 py-2.5 text-right font-semibold">Seluruh IKSK</th>
            <th className="px-4 py-2.5 text-right font-semibold">Selisih</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-800">
          {rows.map((r) => {
            const diff = r.ro - r.iksk;
            return (
              <tr key={r.label}>
                <td className="px-4 py-2.5">
                  {r.label} kegiatan vs {r.ikskLabel.toLowerCase()} IKSK
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{rupiah(r.ro)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{rupiah(r.iksk)}</td>
                <td
                  className={`px-4 py-2.5 text-right font-semibold tabular-nums ${
                    isZero(diff) ? "text-emerald-700" : "text-red-600"
                  }`}
                >
                  {isZero(diff) ? "Rp 0" : rupiah(diff)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div
        className={`border-t px-4 py-2.5 text-sm ${
          balanced
            ? "border-emerald-100 bg-emerald-50 text-emerald-800"
            : "border-red-100 bg-red-50 text-red-800"
        }`}
      >
        {balanced ? (
          "Sesuai: total kegiatan sama dengan total IKSK."
        ) : (
          <>
            <span className="font-semibold">Belum sesuai.</span>{" "}
            {issues.length > 0
              ? `Periksa: ${issues.map((i) => `${i.code} (${ISSUE_LABEL[i.type]})`).join("; ")}.`
              : "Periksa persentase IKSK tiap kegiatan."}
          </>
        )}
      </div>
    </div>
  );
}
