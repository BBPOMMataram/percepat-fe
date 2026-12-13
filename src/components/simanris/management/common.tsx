"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Search, X } from "lucide-react";
import { extractApiErrorMessage } from "../lib/simanrisApi";
import type { ManagedUserRole, SimanrisEmployeeCandidate } from "../types";
import { MANAGED_USER_ROLE_LABELS } from "../types";
import { inputClass } from "../proposal/shared";

export type Notice = { type: "success" | "error"; text: string } | null;

export function NoticeBar({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  if (!notice) return null;
  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
        notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
      }`}
      role="status"
    >
      <span>{notice.text}</span>
      <button type="button" onClick={onClose} aria-label="Tutup pesan" className="shrink-0 opacity-70 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

const ROLE_STYLES: Record<ManagedUserRole, string> = {
  pic_simanris: "border-[#005baa]/30 bg-blue-50 text-[#004281]",
  tim_manris: "border-emerald-200 bg-emerald-50 text-emerald-700",
  katim: "border-violet-200 bg-violet-50 text-violet-700",
  pimpinan: "border-amber-200 bg-amber-50 text-amber-800",
  staf: "border-slate-200 bg-slate-50 text-slate-600",
};

export function RoleBadge({ role }: { role: ManagedUserRole }) {
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${ROLE_STYLES[role]}`}>
      {MANAGED_USER_ROLE_LABELS[role]}
    </span>
  );
}

/**
 * Pilih beberapa pegawai aktif dari Auth-BPOM (cari nama, email, atau NIP; minimal 2 huruf).
 */
export function CandidateMultiPicker({
  search,
  selected,
  onChange,
}: {
  search: (q: string) => Promise<SimanrisEmployeeCandidate[]>;
  selected: SimanrisEmployeeCandidate[];
  onChange: (next: SimanrisEmployeeCandidate[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SimanrisEmployeeCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    let alive = true;
    const t = setTimeout(() => {
      setLoading(true);
      setError(null);
      search(query.trim())
        .then((rows) => {
          if (alive) setResults(rows);
        })
        .catch((err) => {
          if (alive) setError(extractApiErrorMessage(err, "Gagal mencari pegawai."));
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query, search]);

  const isSelected = (id: string) => selected.some((s) => s.id === id);
  const toggle = (c: SimanrisEmployeeCandidate) =>
    onChange(isSelected(c.id) ? selected.filter((s) => s.id !== c.id) : [...selected, c]);

  return (
    <div className="space-y-2">
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1 rounded-full bg-[#005baa]/10 px-2.5 py-1 text-xs font-semibold text-[#004281]">
              {s.name}
              <button type="button" onClick={() => toggle(s)} aria-label={`Hapus ${s.name}`}>
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          className={`${inputClass} pl-9`}
          placeholder="Cari nama, email, atau NIP pegawai…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {loading && (
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Mencari…
        </p>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
      {results.length > 0 && (
        <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
          {results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => toggle(c)}
                className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50 ${isSelected(c.id) ? "bg-blue-50" : ""}`}
              >
                <span>
                  <span className="font-semibold text-slate-800">{c.name}</span>
                  <span className="block text-xs text-slate-500">
                    {[c.auth_fungsi_name ?? "Tanpa fungsi", c.group_jabatan, c.nip].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {isSelected(c.id) && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#005baa]" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim().length >= 2 && !loading && results.length === 0 && !error && (
        <p className="text-xs text-slate-500">Tidak ada pegawai aktif yang cocok.</p>
      )}
    </div>
  );
}
