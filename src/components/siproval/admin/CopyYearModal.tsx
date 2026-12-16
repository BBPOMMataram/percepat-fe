"use client";

import { useEffect, useState } from "react";
import api from "@/utils/api";
import type { IkskYearSummary } from "./IkskYearBar";

/**
 * Salin IKSK (dan penempatan Katim) dari tahun lain ke tahun yang sedang dikelola.
 * Alur: pilih tahun asal -> lihat pratinjau -> salin. IKSK yang nomornya sudah ada dilewati,
 * sehingga aman diulang.
 */

type CopyPlan = {
  create: { nomor: number; name: string }[];
  skip: { nomor: number; name: string }[];
  katim: { user_id: string; name: string; nomor: number }[];
};

type Props = {
  open: boolean;
  toYear: number;
  years: IkskYearSummary[];
  endpoint: string;
  authQuery: string;
  /** Bawaan centang "salin juga Katim" */
  withKatimDefault?: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
};

const errorText = (err: unknown, fallback: string) => {
  const e = err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } };
  const firstValidation = e.response?.data?.errors ? Object.values(e.response.data.errors)[0]?.[0] : undefined;
  return firstValidation || e.response?.data?.message || fallback;
};

export default function CopyYearModal({
  open,
  toYear,
  years,
  endpoint,
  authQuery,
  withKatimDefault = true,
  onClose,
  onDone,
}: Props) {
  const sources = years.filter((y) => y.year !== toYear && y.iksk_count > 0);
  const [fromYear, setFromYear] = useState<number | "">("");
  const [withKatim, setWithKatim] = useState(withKatimDefault);
  const [plan, setPlan] = useState<CopyPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    // Bawaan: tahun asal terdekat sebelum tahun tujuan
    const before = sources.filter((y) => y.year < toYear);
    const pick = before.length > 0 ? before[before.length - 1] : sources[0];
    setFromYear(pick ? pick.year : "");
    setWithKatim(withKatimDefault);
    setPlan(null);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, toYear]);

  if (!open) return null;

  const request = async (dryRun: boolean) => {
    if (fromYear === "") {
      setError("Pilih tahun asal.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await api.post(`${endpoint}${authQuery}`, {
        from_year: fromYear,
        to_year: toYear,
        with_katim: withKatim,
        dry_run: dryRun,
      });
      if (dryRun) {
        setPlan(res.data?.data ?? null);
      } else {
        onDone(res.data?.message || "Data berhasil disalin.");
      }
    } catch (err) {
      setError(errorText(err, "Gagal menyalin data."));
    } finally {
      setBusy(false);
    }
  };

  const nothingToCopy = plan !== null && plan.create.length === 0 && plan.katim.length === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div role="dialog" aria-modal="true" className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="bg-[#014083] px-6 py-4 text-white">
          <h2 className="text-lg font-bold">Salin ke Tahun {toYear}</h2>
          <p className="text-sm text-white/80">IKSK disalin dengan nomor dan nama yang sama. Setelah itu tetap bisa diubah.</p>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {sources.length === 0 ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              Belum ada tahun lain yang punya IKSK untuk disalin.
            </p>
          ) : (
            <>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-800">1. Salin dari tahun</span>
                <select
                  value={fromYear}
                  onChange={(e) => {
                    setFromYear(e.target.value === "" ? "" : Number(e.target.value));
                    setPlan(null);
                  }}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:border-[#005baa] focus:outline-none"
                >
                  {sources.map((y) => (
                    <option key={y.year} value={y.year}>
                      {y.year} ({y.iksk_count} IKSK, {y.katim_count} Katim)
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 px-3 py-3">
                <input
                  type="checkbox"
                  checked={withKatim}
                  onChange={(e) => {
                    setWithKatim(e.target.checked);
                    setPlan(null);
                  }}
                  className="mt-0.5 h-5 w-5 accent-[#005baa]"
                />
                <span className="text-sm text-slate-800">
                  <span className="block font-semibold">2. Salin juga penempatan Katim &amp; PIC pengampu</span>
                  Katim dan PIC pengampu IKSK di tahun asal ikut ditempatkan ke IKSK bernomor sama di {toYear}.
                </span>
              </label>

              {plan && (
                <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
                  <p className="font-semibold text-slate-900">Pratinjau</p>
                  <ul className="space-y-1 text-slate-800">
                    <li>{plan.create.length} IKSK baru akan dibuat di {toYear}</li>
                    {plan.skip.length > 0 && <li>{plan.skip.length} IKSK dilewati karena nomornya sudah ada</li>}
                    {withKatim && <li>{plan.katim.length} penempatan Katim akan disalin</li>}
                  </ul>
                  {plan.create.length > 0 && (
                    <ul className="max-h-40 overflow-y-auto rounded border border-slate-200 bg-white px-3 py-2 text-slate-700">
                      {plan.create.map((i) => (
                        <li key={i.nomor} className="py-0.5">
                          IKSK {i.nomor}. {i.name}
                        </li>
                      ))}
                    </ul>
                  )}
                  {nothingToCopy && <p className="text-slate-600">Tidak ada yang perlu disalin, semuanya sudah ada.</p>}
                </div>
              )}
            </>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800">
              {error}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Batal
          </button>
          {sources.length > 0 &&
            (plan === null ? (
              <button
                type="button"
                onClick={() => request(true)}
                disabled={busy}
                className="h-11 rounded-lg bg-[#005baa] px-6 text-sm font-semibold text-white hover:bg-[#004b8d] disabled:bg-slate-300"
              >
                {busy ? "Memeriksa..." : "Lihat Pratinjau"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => request(false)}
                disabled={busy || nothingToCopy}
                className="h-11 rounded-lg bg-[#005baa] px-6 text-sm font-semibold text-white hover:bg-[#004b8d] disabled:bg-slate-300"
              >
                {busy ? "Menyalin..." : "Salin Sekarang"}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
