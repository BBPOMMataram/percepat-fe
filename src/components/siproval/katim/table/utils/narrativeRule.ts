/**
 * Aturan isian narasi wajib (Kendala, RTL, alasan "Tidak Ada Kendala/RTL").
 * Batas angkanya dikirim server (config siproval.catatan_wajib) dan diperiksa ulang di server
 * (App\Support\NarrativeNoteRule); di sini hanya untuk memberi tahu pengguna sebelum menyimpan.
 */
export type NoteRules = { min_chars: number; min_words: number };

// Dibuat lewat RegExp agar tidak bergantung pada target kompilasi TypeScript
const CHAR_RE = new RegExp("[\\p{L}\\p{N}]", "gu");
const WORD_RE = new RegExp("[\\p{L}\\p{N}]*\\p{L}[\\p{L}\\p{N}]*", "gu");

/** Pesan bila isian belum memenuhi aturan; null bila sudah memenuhi atau aturan belum dikirim server. */
export function narrativeProblem(
  text: string | null | undefined,
  rules: NoteRules | null | undefined,
  label: string,
): string | null {
  if (!rules) return null;
  const clean = String(text ?? "").trim();
  const chars = clean.match(CHAR_RE)?.length ?? 0;
  const words = clean.match(WORD_RE)?.length ?? 0;
  if (chars === 0) {
    return `${label} wajib dijelaskan dengan kalimat, tidak boleh kosong atau hanya tanda seperti "-" atau ".".`;
  }
  if (chars < rules.min_chars || words < rules.min_words) {
    return `${label} terlalu singkat. Jelaskan minimal ${rules.min_words} kata dan ${rules.min_chars} huruf/angka.`;
  }
  return null;
}

/** Baca aturan dari respons server; nilai tidak valid dianggap belum ada (server tetap memeriksa). */
export function parseNoteRules(raw: unknown): NoteRules | null {
  const r = raw as Partial<NoteRules> | null | undefined;
  const minChars = Number(r?.min_chars);
  const minWords = Number(r?.min_words);
  if (!Number.isFinite(minChars) || !Number.isFinite(minWords)) return null;
  return { min_chars: minChars, min_words: minWords };
}
