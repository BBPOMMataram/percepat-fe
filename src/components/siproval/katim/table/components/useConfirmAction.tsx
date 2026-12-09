"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ConfirmDialogModal } from "./ConfirmDialogModal";
import type { ConfirmDialogState } from "../types/tableTypes";

export type ConfirmActionOptions = {
  /** Judul dialog; bawaan: "Hapus data?" (danger) atau "Lanjutkan perubahan?" */
  title?: string;
  /** Kalimat utama: apa yang akan terjadi */
  message: string;
  /** Nama objek yang dihapus/diubah, ditampilkan sebagai butir pertama rincian */
  target?: string;
  /** Peringatan bertanda seru (mis. "Tindakan ini tidak bisa dibatalkan.") */
  note?: string;
  details?: string[];
  /** true untuk penghapusan: tombol konfirmasi merah */
  danger?: boolean;
  confirmLabel?: string;
  /** Bila diisi, tombol konfirmasi baru aktif setelah kotak centang ini dicentang */
  acknowledgeLabel?: string;
};

/**
 * Konfirmasi bersama untuk aksi yang mengubah/menghapus data di database.
 * Memakai ConfirmDialogModal yang sudah ada, dengan tombol "Batal" dan "Ya, Lanjutkan".
 *
 *   const { confirmAction, confirmDialog } = useConfirmAction();
 *   if (!(await confirmAction({ message: "...", target: nama, danger: true }))) return;
 *   ...render {confirmDialog} sekali di komponen.
 */
export function useConfirmAction() {
  const [dialog, setDialog] = useState<ConfirmDialogState | null>(null);
  const resolverRef = useRef<((ok: boolean) => void) | null>(null);

  const settle = useCallback((ok: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(ok);
  }, []);

  // Komponen dilepas saat dialog masih terbuka: anggap batal agar aksi tidak menggantung.
  useEffect(() => () => settle(false), [settle]);

  const confirmAction = useCallback(
    (opts: ConfirmActionOptions) =>
      new Promise<boolean>((resolve) => {
        settle(false); // permintaan sebelumnya yang belum dijawab dianggap batal
        resolverRef.current = resolve;
        const details = [
          ...(opts.target ? [opts.target] : []),
          ...(opts.details || []),
        ];
        setDialog({
          tone: opts.danger ? "rose" : "amber",
          icon: "",
          title:
            opts.title || (opts.danger ? "Hapus data?" : "Lanjutkan perubahan?"),
          message: opts.message,
          note: opts.note,
          details: details.length > 0 ? details : undefined,
          confirmLabel: opts.confirmLabel || "Ya, Lanjutkan",
          cancelLabel: "Batal",
          acknowledgeLabel: opts.acknowledgeLabel,
          onConfirm: () => settle(true),
        });
      }),
    [settle],
  );

  // ConfirmDialogModal memanggil onClose lalu onConfirm; "batal" ditunda satu microtask
  // supaya jawaban "Ya" yang datang sesudahnya tetap yang dipakai.
  const handleClose = useCallback(() => {
    setDialog(null);
    queueMicrotask(() => settle(false));
  }, [settle]);

  const confirmDialog = <ConfirmDialogModal dialog={dialog} onClose={handleClose} />;

  return { confirmAction, confirmDialog };
}

export default useConfirmAction;
