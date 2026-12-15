"use client";

import { useState } from "react";

/**
 * Bilah tahun untuk menu PIC (Kelola IKSK, Kelola User/Katim, Kelola Anggota).
 * Tahun diambil dari tabel `years` (local_rhpk_years); tiap tombol menampilkan ringkasan isi tahunnya
 * agar PIC langsung tahu tahun mana yang sedang dikerjakan.
 */

export type IkskYearSummary = { year: number; iksk_count: number; katim_count: number };

type Props = {
  years: IkskYearSummary[];
  selected: number | null;
  onSelect: (year: number) => void;
  /** Ringkasan yang ditampilkan di bawah angka tahun */
  summary?: (y: IkskYearSummary) => string;
  /** Bila diisi, tampil tombol "+ Tambah Tahun" */
  onAddYear?: (year: number) => Promise<void>;
  disabled?: boolean;
};

const defaultSummary = (y: IkskYearSummary) => `${y.iksk_count} IKSK · ${y.katim_count} Katim`;

export default function IkskYearBar({ years, selected, onSelect, summary = defaultSummary, onAddYear, disabled }: Props) {
  const [adding, setAdding] = useState(false);
  const [newYear, setNewYear] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const lastYear = years.length > 0 ? years[years.length - 1].year : new Date().getFullYear();

  const startAdd = () => {
    setNewYear(String(lastYear + 1));
    setError("");
    setAdding(true);
  };

  const submitAdd = async () => {
    const year = Number(newYear);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      setError("Isi tahun 4 angka, misalnya 2027.");
      return;
    }
    if (years.some((y) => y.year === year)) {
      setError(`Tahun ${year} sudah ada.`);
      return;
    }
    if (!onAddYear) return;
    setBusy(true);
    setError("");
    try {
      await onAddYear(year);
      setAdding(false);
    } catch (err) {
      const e = err as { response?: { data?: { message?: string } } };
      setError(e.response?.data?.message || "Gagal menambah tahun.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Pilih tahun" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="mb-3 text-sm font-semibold text-slate-800">Pilih tahun yang akan dikelola</p>
      <div className="flex flex-wrap items-stretch gap-2">
        {years.map((y) => {
          const active = y.year === selected;
          return (
            <button
              key={y.year}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(y.year)}
              aria-pressed={active}
              className={`min-w-[132px] rounded-xl border px-4 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                active
                  ? "border-[#005baa] bg-[#005baa] text-white shadow-sm"
                  : "border-slate-300 bg-white text-slate-800 hover:border-[#005baa] hover:bg-[#005baa]/5"
              }`}
            >
              <span className="block text-lg font-bold leading-tight">{y.year}</span>
              <span className={`block text-xs ${active ? "text-white/85" : "text-slate-500"}`}>{summary(y)}</span>
            </button>
          );
        })}

        {onAddYear &&
          (adding ? (
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-[#005baa] px-3 py-2">
              <input
                type="number"
                inputMode="numeric"
                value={newYear}
                onChange={(e) => setNewYear(e.target.value)}
                aria-label="Tahun baru"
                className="h-10 w-24 rounded-lg border border-slate-300 px-2 text-base font-semibold focus:border-[#005baa] focus:outline-none"
              />
              <button
                type="button"
                onClick={submitAdd}
                disabled={busy}
                className="h-10 rounded-lg bg-[#005baa] px-3 text-sm font-semibold text-white hover:bg-[#004b8d] disabled:bg-slate-300"
              >
                {busy ? "Menyimpan..." : "Tambah"}
              </button>
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="h-10 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={startAdd}
              disabled={disabled}
              className="min-w-[132px] rounded-xl border border-dashed border-slate-400 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-[#005baa] hover:text-[#005baa]"
            >
              + Tambah Tahun
            </button>
          ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
