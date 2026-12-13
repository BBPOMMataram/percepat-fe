import * as XLSX from 'xlsx';
import { InstansiItem, KerjasamaItem } from './types';

export interface ParsedMouRow {
  rowKey: string;
  selected: boolean;
  isDuplicate: boolean;
  nomor: string;
  jenis: 'MoU' | 'PKS';
  mitraNama: string;
  mitraKategori: 'Pemda' | 'Kampus' | 'Profesi' | 'Vertikal' | 'Lainnya';
  existingInstansiId?: string;
  judul: string;
  ruangLingkup: string;
  dokumenNama: string;
  pdfFile?: File | null;
  tglTtd: string;
  tglMulai: string;
  tglSelesai: string;
  tanpaBatas: boolean;
  pic: string;
}

const BULAN_ID: Record<string, string> = {
  januari: '01',
  jan: '01',
  februari: '02',
  feb: '02',
  pebruari: '02',
  maret: '03',
  mar: '03',
  april: '04',
  apr: '04',
  mei: '05',
  may: '05',
  juni: '06',
  jun: '06',
  juli: '07',
  jul: '07',
  agustus: '08',
  agu: '08',
  ags: '08',
  aug: '08',
  september: '09',
  sep: '09',
  sept: '09',
  oktober: '10',
  okt: '10',
  oct: '10',
  november: '11',
  nov: '11',
  nopember: '11',
  desember: '12',
  des: '12',
  dec: '12',
};

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function parseIndoDate(raw: unknown): string {
  if (raw === null || raw === undefined) return '';

  // Excel serial date number
  if (typeof raw === 'number' && raw > 20000 && raw < 90000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`;
    }
  }

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return `${raw.getFullYear()}-${pad2(raw.getMonth() + 1)}-${pad2(raw.getDate())}`;
  }

  const str = String(raw).replace(/\s+/g, ' ').trim();
  if (!str || str === '-') return '';

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[1]}-${pad2(Number(isoMatch[2]))}-${pad2(Number(isoMatch[3]))}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${pad2(Number(dmyMatch[2]))}-${pad2(Number(dmyMatch[1]))}`;
  }

  // "09 Desember 2024" or "9 Des 2024"
  const indoMatch = str.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (indoMatch) {
    const mon = BULAN_ID[indoMatch[2].toLowerCase()];
    if (mon) {
      return `${indoMatch[3]}-${mon}-${pad2(Number(indoMatch[1]))}`;
    }
  }

  return '';
}

function guessInstansiKategori(
  nama: string,
): 'Pemda' | 'Kampus' | 'Profesi' | 'Vertikal' | 'Lainnya' {
  const s = nama.toLowerCase();
  if (
    /\b(universitas|institut|politeknik|poltekkes|stikes|akademi|kampus|sekolah tinggi|uin|unram)\b/.test(
      s,
    )
  ) {
    return 'Kampus';
  }
  if (/\b(ikatan|himpunan|asosiasi|perhimpunan|persatuan|idi|iai|pafi|ibi|ppni)\b/.test(s)) {
    return 'Profesi';
  }
  if (
    /\b(pemerintah daerah|pemprov|pemkab|pemkot|pemerintah kabupaten|pemerintah kota|pemerintah provinsi|dinas )\b/.test(
      s,
    )
  ) {
    return 'Pemda';
  }
  if (
    /\b(kementerian|kepolisian|polri|badan |direktorat jenderal|kejaksaan|tni|komisi|lembaga|bpom|barantin|bea dan cukai)\b/.test(
      s,
    )
  ) {
    return 'Vertikal';
  }
  return 'Lainnya';
}

function guessJenisDokumen(rawJenis: string, dokumenNama: string, judul: string): 'MoU' | 'PKS' {
  const combined = `${rawJenis} ${dokumenNama} ${judul}`.toLowerCase();
  if (/\bpks\b|perjanjian kerja sama/.test(combined)) return 'PKS';
  return 'MoU';
}

function norm(s: string): string {
  return String(s || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export async function parseMouExcelFile(
  file: File,
  existingInstansi: InstansiItem[],
  existingKerjasama: KerjasamaItem[],
): Promise<ParsedMouRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<any[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (!matrix.length) return [];

  // Find header row (scan first 10 rows for keywords like "mitra", "judul", "instansi")
  let headerIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 10); i++) {
    const joined = (matrix[i] || []).map((c) => norm(String(c))).join(' | ');
    if (
      (joined.includes('mitra') || joined.includes('instansi')) &&
      (joined.includes('judul') || joined.includes('ruang lingkup') || joined.includes('dokumen'))
    ) {
      headerIdx = i;
      break;
    }
  }

  const headers = (matrix[headerIdx] || []).map((h) => norm(String(h)));

  const findCol = (patterns: RegExp[]): number => {
    for (const pat of patterns) {
      const idx = headers.findIndex((h) => pat.test(h));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const colNo = findCol([/^no\.?$/, /^nomor urut/]);
  const colNomor = findCol([/nomor\s*(dokumen|mou|pks|surat|kerja)/, /^nomor$/]);
  const colJenis = findCol([/^jenis/]);
  const colMitra = findCol([/mitra/, /instansi/, /pihak/]);
  const colJudul = findCol([/judul/, /tentang/, /nama kerja/]);
  const colRl = findCol([/ruang\s*lingkup/]);
  const colDok = findCol([/dokumen/, /naskah/, /file/]);
  const colTtd = findCol([/ttd/, /tanda\s*tangan/]);
  const colMulai = findCol([/mulai/, /awal/]);
  const colSelesai = findCol([/selesai/, /berakhir/, /akhir/]);
  const colPic = findCol([/pic/, /kontak/, /narahubung/]);

  // Index existing instansi & kerjasama for matching/dedup
  const insByName = new Map<string, InstansiItem>();
  existingInstansi.forEach((ins) => {
    insByName.set(norm(ins.nama), ins);
  });

  const existingKsKeys = new Set<string>();
  existingKerjasama.forEach((k) => {
    existingKsKeys.add(`${norm(k.instansi_nama || '')}|${norm(k.judul)}`);
    existingKsKeys.add(`${k.instansi_id}|${norm(k.judul)}`);
  });

  const rows: ParsedMouRow[] = [];
  let seq = 0;

  for (let r = headerIdx + 1; r < matrix.length; r++) {
    const line = matrix[r] || [];
    const cell = (idx: number) =>
      idx >= 0 && idx < line.length ? String(line[idx] ?? '').trim() : '';
    const rawCell = (idx: number) => (idx >= 0 && idx < line.length ? line[idx] : '');

    const mitraNama = cell(colMitra);
    const judul = cell(colJudul);
    if (!mitraNama && !judul) continue;

    seq += 1;
    const noVal = cell(colNo).replace(/\.0$/, '') || String(seq);
    const dokumenNama = cell(colDok);
    const jenis = guessJenisDokumen(cell(colJenis), dokumenNama, judul);
    const nomorRaw = cell(colNomor);
    const nomor = nomorRaw || `${jenis}-BPOM-${pad2(Number(noVal) || seq)}`;

    const tglTtd = parseIndoDate(rawCell(colTtd));
    const tglMulai = parseIndoDate(rawCell(colMulai));
    const tglSelesai = parseIndoDate(rawCell(colSelesai));
    const ruangLingkup = cell(colRl);
    const pic = cell(colPic);

    const matchedIns = insByName.get(norm(mitraNama));
    const isDuplicate =
      existingKsKeys.has(`${norm(mitraNama)}|${norm(judul)}`) ||
      (matchedIns ? existingKsKeys.has(`${matchedIns.id}|${norm(judul)}`) : false);

    rows.push({
      rowKey: `row-${r}-${seq}`,
      selected: !isDuplicate,
      isDuplicate,
      nomor,
      jenis,
      mitraNama,
      mitraKategori:
        (matchedIns?.jenis as ParsedMouRow['mitraKategori']) ||
        guessInstansiKategori(mitraNama),
      existingInstansiId: matchedIns?.id,
      judul,
      ruangLingkup,
      dokumenNama,
      tglTtd,
      tglMulai,
      tglSelesai,
      tanpaBatas: !tglSelesai && Boolean(tglMulai),
      pic,
    });
  }

  return rows;
}
