"use client";

import React from "react";
import type { CollabModalState } from "../types/tableTypes";
import { SIDEBAR_TONE } from "../constants/tableConstants";
import { formatNoteTimestamp } from "../utils/tableFormatting";

export interface CollabNotesModalProps {
  modal: CollabModalState | null;
  user: any;
  isPicUser: boolean;
  savingCollab: boolean;
  onClose: () => void;
  onUpdateModal: (updated: CollabModalState) => void;
  onSaveEditedNote: (index: number) => void;
  onDeleteNote: (index: number) => void;
  onSave: () => void;
}

/** Catatan milik pengguna yang sedang masuk (penanda tampilan saja; hak ubah tetap diperiksa server). */
function isOwnNote(author: string, userName: string): boolean {
  if (!author || !userName) return false;
  const a = author.toLowerCase();
  const u = userName.toLowerCase();
  return a.includes(u) || u.includes(a);
}

function guideText(isLocked: boolean, isPicUser: boolean): string {
  if (isLocked) return "Bulan ini terkunci. Catatan hanya bisa dilihat.";
  const base =
    "Tulis catatan baru di kotak bawah, lalu klik Simpan. Nama dan tanggal ditambahkan otomatis.";
  return isPicUser
    ? `${base} Sebagai PIC, Anda bisa mengubah atau menghapus semua catatan.`
    : `${base} Catatan Katim lain tidak bisa Anda ubah.`;
}

export const CollabNotesModal: React.FC<CollabNotesModalProps> = ({
  modal,
  user,
  isPicUser,
  savingCollab,
  onClose,
  onUpdateModal,
  onSaveEditedNote,
  onDeleteNote,
  onSave,
}) => {
  if (!modal) return null;

  const userName: string = user?.name || "";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Judul */}
        <div className={`px-6 py-4 ${SIDEBAR_TONE.solid}`}>
          <h3 className="text-base font-bold">Catatan {modal.colLabel}</h3>
          <p className="text-xs text-white/70">
            {modal.monthName} · Kolom {modal.colLetter}
          </p>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <p
            className={`rounded-xl border px-4 py-3 text-xs leading-relaxed ${SIDEBAR_TONE.soft} ${SIDEBAR_TONE.text}`}
          >
            {guideText(modal.isLocked, isPicUser)}
          </p>

          {modal.noteError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
            >
              {modal.noteError}
            </p>
          )}

          {/* Daftar catatan */}
          <div>
            <h4 className="mb-2 text-xs font-bold text-slate-800">
              Catatan tersimpan ({modal.notes.length})
            </h4>

            {modal.notes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">
                Belum ada catatan untuk bulan ini.
              </p>
            ) : (
              <ol className="space-y-2">
                {modal.notes.map((note, nIdx) => {
                  const isOwn = isOwnNote(note.author, userName);
                  const isEditingThis = modal.editingIndex === nIdx;
                  const savedAt = formatNoteTimestamp(note.addedAt);
                  const canChange = !modal.isLocked && (isOwn || isPicUser);

                  return (
                    <li
                      key={nIdx}
                      className={`rounded-xl border p-3 ${
                        isOwn ? SIDEBAR_TONE.soft : "border-slate-200 bg-white"
                      }`}
                    >
                      {isEditingThis ? (
                        <div className="space-y-2">
                          <textarea
                            value={modal.editingText}
                            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                              onUpdateModal({
                                ...modal,
                                editingText: e.target.value,
                                noteError: "",
                              })
                            }
                            rows={2}
                            className={`w-full rounded-lg border border-slate-300 p-2 text-xs text-slate-900 ${SIDEBAR_TONE.field}`}
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateModal({
                                  ...modal,
                                  editingIndex: null,
                                  editingText: "",
                                })
                              }
                              className="rounded-lg px-3 py-1 text-xs text-slate-600 hover:bg-slate-100"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => onSaveEditedNote(nIdx)}
                              className={`rounded-lg px-3 py-1 text-xs font-bold ${SIDEBAR_TONE.button}`}
                            >
                              Selesai
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`mt-0.5 shrink-0 text-xs font-bold ${SIDEBAR_TONE.text}`}
                            >
                              {nIdx + 1}.
                            </span>
                            <div className="space-y-1">
                              <p className="text-xs font-medium leading-relaxed text-slate-800">
                                {note.text}
                              </p>
                              {(note.author || savedAt) && (
                                <p className="text-[11px] text-slate-500">
                                  {note.author && (
                                    <span
                                      className={
                                        isOwn
                                          ? `font-semibold ${SIDEBAR_TONE.text}`
                                          : "font-semibold text-slate-600"
                                      }
                                    >
                                      {note.author}
                                      {isOwn ? " (Anda)" : ""}
                                    </span>
                                  )}
                                  {note.author && savedAt ? " · " : ""}
                                  {savedAt}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Katim hanya dapat mengubah/menghapus catatannya sendiri; PIC/Admin semua catatan */}
                          {canChange && (
                            <div className="flex shrink-0 items-center gap-3 text-[11px] font-semibold">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateModal({
                                    ...modal,
                                    editingIndex: nIdx,
                                    editingText: note.text,
                                  })
                                }
                                className={SIDEBAR_TONE.link}
                              >
                                Ubah
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteNote(nIdx)}
                                className="text-rose-600 hover:underline"
                              >
                                Hapus
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Tambah catatan */}
          {!modal.isLocked && (
            <div className="space-y-2">
              <label
                htmlFor="collab-note-new"
                className="block text-xs font-bold text-slate-800"
              >
                Tambah catatan baru
              </label>
              <textarea
                id="collab-note-new"
                value={modal.newNoteText}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                  onUpdateModal({
                    ...modal,
                    newNoteText: e.target.value,
                    noteError: "",
                  })
                }
                placeholder={`Tulis ${modal.colLabel.toLowerCase()} di sini...`}
                rows={3}
                className={`w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 ${SIDEBAR_TONE.field}`}
              />
              {modal.noteRules && (
                <p className="text-[11px] text-slate-500">
                  Tulis berupa penjelasan, minimal {modal.noteRules.min_words} kata dan{" "}
                  {modal.noteRules.min_chars} huruf/angka. Isian &quot;-&quot; atau &quot;.&quot; tidak diterima.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={savingCollab}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            {modal.isLocked ? "Tutup" : "Batal"}
          </button>
          {!modal.isLocked && (
            <button
              type="button"
              disabled={savingCollab}
              onClick={onSave}
              className={`rounded-xl px-5 py-2 text-xs font-bold transition ${SIDEBAR_TONE.button}`}
            >
              {savingCollab ? "Menyimpan..." : "Simpan"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CollabNotesModal;
