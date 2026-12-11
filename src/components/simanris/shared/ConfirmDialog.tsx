"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, CheckCircle2, Info, Pencil, Plus, Send, Trash2 } from "lucide-react";

/**
 * Peringatan reusable sebelum aksi CRUD diproses sistem.
 *
 * Pemakaian:
 *   const confirm = useConfirm();
 *   if (!(await confirm({ action: "delete", entity: "Usulan Manris", target: "Fungsi TU" }))) return;
 *   await simanrisApi.deleteManrisProposal(id);
 *
 * Judul, pesan, dan label tombol punya teks bawaan per jenis aksi; semuanya bisa ditimpa.
 * Bila dipakai di luar <ConfirmProvider>, otomatis jatuh ke window.confirm agar aksi tetap terlindungi.
 */

export type ConfirmAction = "create" | "update" | "delete" | "submit" | "status" | "danger";

export interface ConfirmDetail {
  label: string;
  value: ReactNode;
}

export interface ConfirmOptions {
  /** Jenis aksi; menentukan warna, ikon, dan teks bawaan. */
  action: ConfirmAction;
  /** Nama data yang diproses, mis. "Usulan Manris". */
  entity?: string;
  /** Data spesifik yang terkena, mis. nama fungsi atau judul usulan. */
  target?: string;
  title?: string;
  message?: ReactNode;
  /** Ringkasan isian yang akan diproses (label: nilai). */
  details?: ConfirmDetail[];
  confirmLabel?: string;
  cancelLabel?: string;
  /** Tampilkan catatan "tidak dapat dibatalkan". Bawaan: true untuk delete. */
  irreversible?: boolean;
}

type Tone = { icon: typeof Info; iconBox: string; button: string };

const TONES: Record<ConfirmAction, Tone> = {
  create: { icon: Plus, iconBox: "bg-blue-50 text-[#005baa]", button: "bg-[#005baa] hover:bg-[#004281] focus-visible:ring-[#005baa]" },
  update: { icon: Pencil, iconBox: "bg-blue-50 text-[#005baa]", button: "bg-[#005baa] hover:bg-[#004281] focus-visible:ring-[#005baa]" },
  submit: { icon: Send, iconBox: "bg-emerald-50 text-emerald-600", button: "bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-600" },
  status: { icon: CheckCircle2, iconBox: "bg-amber-50 text-amber-600", button: "bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-600" },
  delete: { icon: Trash2, iconBox: "bg-red-50 text-red-600", button: "bg-red-600 hover:bg-red-700 focus-visible:ring-red-600" },
  danger: { icon: AlertTriangle, iconBox: "bg-red-50 text-red-600", button: "bg-red-600 hover:bg-red-700 focus-visible:ring-red-600" },
};

function quoted(target?: string) {
  return target ? ` "${target}"` : "";
}

/** Teks bawaan per aksi. */
export function defaultConfirmText(o: ConfirmOptions): { title: string; message: string; confirmLabel: string } {
  const entity = o.entity ?? "data";
  const t = quoted(o.target);
  switch (o.action) {
    case "create":
      return { title: `Simpan ${entity}?`, message: `${entity}${t} akan disimpan ke sistem. Pastikan isian sudah benar.`, confirmLabel: "Ya, simpan" };
    case "update":
      return { title: `Simpan perubahan ${entity}?`, message: `Data ${entity}${t} akan diganti dengan isian terbaru.`, confirmLabel: "Ya, simpan perubahan" };
    case "submit":
      return { title: `Kirim ${entity}?`, message: `${entity}${t} akan dikirim dan diproses oleh sistem.`, confirmLabel: "Ya, kirim" };
    case "status":
      return { title: `Ubah status ${entity}?`, message: `Status ${entity}${t} akan diperbarui.`, confirmLabel: "Ya, lanjutkan" };
    case "delete":
      return { title: `Hapus ${entity}?`, message: `${entity}${t} akan dihapus dari sistem.`, confirmLabel: "Ya, hapus" };
    case "danger":
    default:
      return { title: "Lanjutkan tindakan ini?", message: `Tindakan pada ${entity}${t} akan diproses.`, confirmLabel: "Ya, lanjutkan" };
  }
}

function toPlainText(o: ConfirmOptions): string {
  const d = defaultConfirmText(o);
  const msg = typeof o.message === "string" ? o.message : d.message;
  return `${o.title ?? d.title}\n\n${msg}`;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Hook utama. Kembalikan fungsi async yang bernilai true bila pengguna menyetujui. */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  return useCallback<ConfirmFn>(
    (options) => {
      if (ctx) return ctx(options);
      if (typeof window === "undefined") return Promise.resolve(false);
      return Promise.resolve(window.confirm(toPlainText(options)));
    },
    [ctx],
  );
}

type Pending = { options: ConfirmOptions; resolve: (ok: boolean) => void };

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const pendingRef = useRef<Pending | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      // Satu dialog dalam satu waktu: dialog lama dianggap dibatalkan.
      pendingRef.current?.resolve(false);
      const next = { options, resolve };
      pendingRef.current = next;
      setPending(next);
    });
  }, []);

  const close = useCallback((ok: boolean) => {
    pendingRef.current?.resolve(ok);
    pendingRef.current = null;
    setPending(null);
  }, []);

  useEffect(() => () => pendingRef.current?.resolve(false), []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <ConfirmDialog options={pending.options} onClose={close} />}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({ options, onClose }: { options: ConfirmOptions; onClose: (ok: boolean) => void }) {
  const defaults = defaultConfirmText(options);
  const tone = TONES[options.action] ?? TONES.danger;
  const Icon = tone.icon;
  const destructive = options.action === "delete" || options.action === "danger";
  const irreversible = options.irreversible ?? options.action === "delete";
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Aksi berbahaya: fokus awal di "Batal" agar Enter tidak langsung menghapus.
    (destructive ? cancelRef : confirmRef).current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [destructive, onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose(false);
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="simanris-confirm-title"
        aria-describedby="simanris-confirm-message"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.iconBox}`}>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="simanris-confirm-title" className="text-base font-bold text-slate-900">
              {options.title ?? defaults.title}
            </h2>
            <div id="simanris-confirm-message" className="mt-1 text-sm leading-relaxed text-slate-600">
              {options.message ?? defaults.message}
            </div>
          </div>
        </div>

        {options.details && options.details.length > 0 && (
          <dl className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/60 text-sm">
            {options.details.map((d) => (
              <div key={d.label} className="flex justify-between gap-3 px-3 py-2">
                <dt className="text-slate-500">{d.label}</dt>
                <dd className="text-right font-semibold text-slate-800">{d.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {irreversible && (
          <p className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Tindakan ini tidak dapat dibatalkan.
          </p>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => onClose(false)}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-1"
          >
            {options.cancelLabel ?? "Batal"}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={() => onClose(true)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${tone.button}`}
          >
            {options.confirmLabel ?? defaults.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
