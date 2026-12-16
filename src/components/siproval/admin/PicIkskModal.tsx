"use client";

import { useEffect, useState } from "react";

/**
 * Atur PIC pengampu satu IKSK. PIC yang dipetakan hanya bisa MENGUBAH data IKSK ampuannya; IKSK lain tetap
 * bisa dilihat. Daftar pilihan berisi akun PIC SIPROVAL dari server (bbpo_auth), bukan daftar nama di kode.
 */

export type PicCandidate = { user_id: string; name: string; email: string };
export type PicAssignment = { user_id: string; name: string };

type Props = {
  open: boolean;
  ikskLabel: string;
  year: number | null;
  candidates: PicCandidate[];
  selected: PicAssignment[];
  saving: boolean;
  error: string;
  onClose: () => void;
  onSave: (userIds: string[]) => void;
};

export default function PicIkskModal({
  open,
  ikskLabel,
  year,
  candidates,
  selected,
  saving,
  error,
  onClose,
  onSave,
}: Props) {
  const [picked, setPicked] = useState<string[]>([]);

  // Isi ulang pilihan hanya saat modal dibuka untuk IKSK lain (bukan setiap render)
  useEffect(() => {
    if (open) setPicked(selected.map((p) => p.user_id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ikskLabel]);

  if (!open) return null;

  const toggle = (userId: string) =>
    setPicked((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="bg-[#014083] px-6 py-4 text-white">
          <h2 className="text-lg font-bold">PIC pengampu {ikskLabel}</h2>
          <p className="text-sm text-white/80">Tahun {year}</p>
        </div>
        <div className="space-y-4 px-6 py-5">
          <p className="text-sm text-slate-600">
            PIC yang dipilih hanya bisa <strong>mengubah</strong> IKSK yang diampunya. IKSK lain tetap bisa dilihat.
            PIC yang belum punya IKSK ampuan di tahun ini tetap bisa mengubah semua IKSK.
          </p>
          {candidates.length === 0 ? (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
              Belum ada akun PIC SIPROVAL yang terbaca dari database akun.
            </p>
          ) : (
            <fieldset className="max-h-72 space-y-1.5 overflow-y-auto">
              <legend className="mb-2 text-sm font-semibold text-slate-800">Pilih PIC</legend>
              {candidates.map((c) => (
                <label
                  key={c.user_id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={picked.includes(c.user_id)}
                    onChange={() => toggle(c.user_id)}
                    className="h-4 w-4 accent-[#005baa]"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-900">{c.name || c.email}</span>
                    {c.email && <span className="block truncate text-xs text-slate-500">{c.email}</span>}
                  </span>
                </label>
              ))}
            </fieldset>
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
            className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(picked)}
            className="h-11 rounded-lg bg-[#005baa] px-6 text-sm font-semibold text-white hover:bg-[#004b8d] disabled:bg-slate-300"
          >
            {saving ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </div>
    </div>
  );
}
