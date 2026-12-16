"use client";

import { Icon } from "@iconify/react";
import type { TmsDetailTarget } from "../services/rhpkApiService";

/**
 * Tombol kecil di sel angka TMS/TMK: membuka formulir rincian produk sel itu (panel TmsDetailPanel).
 * Tampil hanya bila angkanya > 0 atau sudah ada rincian. Warna menandai kelengkapan rincian.
 */
type Props = {
  target: TmsDetailTarget;
  term: string;
  onOpen: (target: TmsDetailTarget) => void;
};

export default function TmsCellButton({ target, term, onOpen }: Props) {
  const expected = target.expected ?? 0;
  const complete = expected > 0 && target.filled === expected;
  const over = target.filled > expected;
  const tone = complete
    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
    : over
      ? "border-red-300 bg-red-50 text-red-800 hover:bg-red-100"
      : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100";
  const label = `Rincian produk ${term}: ${target.filled}/${expected}${target.can_edit ? "" : " (lihat)"}`;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen(target);
      }}
      title={label}
      aria-label={label}
      className={`mt-1 inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold transition ${tone}`}
    >
      <Icon icon={target.can_edit ? "solar:clipboard-list-bold" : "solar:eye-bold"} width={12} />
      <span>
        Rincian {target.filled}/{expected}
      </span>
    </button>
  );
}
