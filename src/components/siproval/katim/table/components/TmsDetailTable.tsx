"use client";

/**
 * Tabel baca rincian produk TMS (cek label). Dipakai di Entry Data RHPK (panel di atas tabel)
 * dan di dashboard Rekap Pengujian. Kolom mengikuti daftar isian dari server (config siproval.tms_detail.fields).
 */

export type TmsField = { key: string; label: string };
export type TmsItem = Record<string, string>;

type Props = {
  fields: TmsField[];
  items: TmsItem[];
  /** Angka TMS bulan itu, untuk menandai rincian yang belum lengkap */
  expected?: number | null;
  compact?: boolean;
  /** Istilah angka: TMS atau TMK */
  term?: string;
};

export default function TmsDetailTable({ fields, items, expected = null, compact = false, term = "TMS" }: Props) {
  const missing = expected !== null ? Math.max(0, expected - items.length) : 0;
  const cell = compact ? "px-3 py-2" : "px-3 py-2.5";

  return (
    <div className="space-y-2">
      {items.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-slate-50 font-bold text-slate-700">
              <tr>
                <th className={`${cell} w-10 text-center`}>No</th>
                {fields.map((f) => (
                  <th key={f.key} className={cell}>
                    {f.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800">
              {items.map((item, i) => (
                <tr key={i} className="align-top">
                  <td className={`${cell} text-center text-slate-500`}>{i + 1}</td>
                  {fields.map((f) => (
                    <td key={f.key} className={`${cell} whitespace-pre-wrap break-words`}>
                      {item[f.key] || "-"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {missing > 0 && (
        <p className="text-xs font-medium text-amber-800">
          {items.length === 0 ? "Rincian produk belum diisi" : `${missing} produk belum dirinci`} (angka {term}: {expected}).
        </p>
      )}
    </div>
  );
}
