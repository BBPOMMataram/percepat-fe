import type jsPDF from "jspdf";
import autoTable, {
  type CellInput,
  type RowInput,
  type Styles,
  type UserOptions,
} from "jspdf-autotable";
import {
  EFISIENSI_COLORS,
  EFISIENSI_SUMMARY_KEYS,
  EFISIENSI_VALUE_KEYS,
  type EfisiensiData,
  type EfisiensiRow,
  type EfisiensiSummary,
} from "./efisiensiTypes";

/** Ekspor Tabel Efisiensi (Word/Excel via HTML, PDF via jsPDF) dari data backend yang sama dengan pratinjau. */

const escapeHtml = (value: string | number): string =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const SUB_HEADERS = ["T", "R", "%", "T", "R", "%"];

/** Lebar kolom (px) untuk Word/Excel agar angka tidak terlipat; urutan: T,R,% output, T,R,% input, IE, TE, Capaian, Kesimpulan. */
const HTML_VALUE_WIDTHS = [60, 60, 52, 100, 100, 50, 42, 42, 78, 100];
const CELL_STYLE = "border:1px solid #000; padding:4px 6px; text-align:center; vertical-align:middle;";

function htmlHead(firstLabel: string, firstWidth: number): string {
  const th = (label: string, attrs = "", width?: number) =>
    `<th ${attrs} style="${CELL_STYLE} background-color:${EFISIENSI_COLORS.headerHex}; font-weight:bold;${width ? ` width:${width}px;` : ""}">${label}</th>`;
  const [, , , , , , ie, te, capaian, kesimpulan] = HTML_VALUE_WIDTHS;
  return `
    <thead>
      <tr>
        ${th("No", 'rowspan="2"', 30)}
        ${th(firstLabel, 'rowspan="2"', firstWidth)}
        ${th("Output", 'colspan="3"')}
        ${th("Input (anggaran)", 'colspan="3"')}
        ${th("IE", 'rowspan="2"', ie)}
        ${th("TE", 'rowspan="2"', te)}
        ${th("Capaian TE", 'rowspan="2"', capaian)}
        ${th("Kesimpulan", 'rowspan="2"', kesimpulan)}
      </tr>
      <tr>${SUB_HEADERS.map((label, idx) => th(label, "", HTML_VALUE_WIDTHS[idx])).join("")}</tr>
    </thead>`;
}

function htmlRow(row: EfisiensiRow, firstCell: string, leftAlignFirst: boolean): string {
  return `<tr>
      <td style="${CELL_STYLE}">${escapeHtml(row.no)}</td>
      <td style="${CELL_STYLE}${leftAlignFirst ? " text-align:left;" : ""}">${escapeHtml(firstCell)}</td>
      ${EFISIENSI_VALUE_KEYS.map((key) => `<td style="${CELL_STYLE} white-space:nowrap;">${escapeHtml(row.cells[key])}</td>`).join("")}
    </tr>`;
}

function htmlSummaryRow(label: string, summary: EfisiensiSummary, background: string): string {
  return `<tr style="font-weight:bold; background-color:${background};">
      <td colspan="4" style="${CELL_STYLE} text-align:left; background-color:${background};">${escapeHtml(label)}</td>
      ${EFISIENSI_SUMMARY_KEYS.map((key) => `<td style="${CELL_STYLE} white-space:nowrap; background-color:${background};">${escapeHtml(summary.cells[key])}</td>`).join("")}
    </tr>`;
}

function htmlTitle(title: string, periode: string): string {
  return `<div style="text-align:center; font-weight:bold; margin:18px 0 6px 0;">
      <div style="font-size:11pt; text-transform:uppercase;">${escapeHtml(title)}</div>
      <div style="font-size:10pt;">${escapeHtml(periode)}</div>
    </div>`;
}

/** Bagian HTML (Word/Excel) Tabel Efisiensi; string kosong bila data belum ada. */
export function buildEfisiensiHtml(
  data: EfisiensiData | null,
  sectionNumber: number,
  sectionTitle: string,
  forExcel: boolean,
): string {
  if (!data) return "";
  const tableAttr = `class="ba-table" ${forExcel ? 'border="1"' : ""}`;

  const kegiatanRows = data.kegiatan.rows
    .map((row) => htmlRow(row, row.kode || row.nama, false))
    .join("");
  const ikskRows = data.iksk.groups
    .map(
      (group) =>
        htmlSummaryRow(group.sasaran, group.summary, EFISIENSI_COLORS.sasaranHex) +
        group.rows.map((row) => htmlRow(row, row.nama, true)).join(""),
    )
    .join("");

  return `
    <br clear="all" style="page-break-before:always" />
    <div style="font-size:11pt; margin-top:8px; margin-bottom:8px;">
      ${sectionNumber}.&nbsp;&nbsp;&nbsp;&nbsp;${escapeHtml(sectionTitle)}
    </div>
    ${htmlTitle(data.kegiatan.title, data.periode_label)}
    <table ${tableAttr}>
      ${htmlHead("KRO", 70)}
      <tbody>
        ${kegiatanRows}
        ${htmlSummaryRow("TOTAL", data.kegiatan.total, EFISIENSI_COLORS.totalHex)}
      </tbody>
    </table>
    <br clear="all" style="page-break-before:always" />
    ${htmlTitle(data.iksk.title, data.periode_label)}
    <table ${tableAttr}>
      ${htmlHead("Indikator", 260)}
      <tbody>
        ${ikskRows}
        ${htmlSummaryRow("TOTAL", data.iksk.total, EFISIENSI_COLORS.totalHex)}
      </tbody>
    </table>`;
}

const pdfSummaryRow = (
  label: string,
  summary: EfisiensiSummary,
  fillColor: [number, number, number],
): RowInput => [
  { content: label, colSpan: 4, styles: { halign: "left", fontStyle: "bold", fillColor } },
  ...EFISIENSI_SUMMARY_KEYS.map(
    (key): CellInput => ({ content: summary.cells[key], styles: { fontStyle: "bold", fillColor } }),
  ),
];

const pdfRow = (row: EfisiensiRow, firstCell: string): RowInput => [
  String(row.no),
  firstCell,
  ...EFISIENSI_VALUE_KEYS.map((key) => row.cells[key]),
];

const pdfHead = (firstLabel: string): RowInput[] => [
  [
    { content: "No", rowSpan: 2 },
    { content: firstLabel, rowSpan: 2 },
    { content: "Output", colSpan: 3 },
    { content: "Input (anggaran)", colSpan: 3 },
    { content: "IE", rowSpan: 2 },
    { content: "TE", rowSpan: 2 },
    { content: "Capaian TE", rowSpan: 2 },
    { content: "Kesimpulan", rowSpan: 2 },
  ],
  SUB_HEADERS,
];

/** Lebar kolom (mm) untuk A4 landscape dengan margin 14 mm (lebar isi 269 mm). */
const KEGIATAN_COLUMN_WIDTHS = [10, 24, 20, 20, 17, 32, 32, 17, 15, 15, 31, 36];
const IKSK_COLUMN_WIDTHS = [9, 74, 15, 15, 15, 27, 27, 14, 12, 12, 20, 29];

const columnStyles = (
  widths: number[],
  leftAlignSecond: boolean,
): Record<number, Partial<Styles>> =>
  Object.fromEntries(
    widths.map((cellWidth, idx): [number, Partial<Styles>] => [
      idx,
      { cellWidth, halign: idx === 1 && leftAlignSecond ? "left" : "center" },
    ]),
  );

/**
 * Tambahkan Tabel Efisiensi ke dokumen PDF (masing-masing tabel di halaman baru, A4 landscape).
 */
export function appendEfisiensiToPdf(
  doc: jsPDF,
  data: EfisiensiData | null,
  options: { sectionNumber: number; sectionTitle: string; marginX: number; labelX: number },
): void {
  if (!data) return;
  const { sectionNumber, sectionTitle, marginX, labelX } = options;
  const pageWidth = doc.internal.pageSize.getWidth();

  const tableStyles: Partial<UserOptions> = {
    theme: "grid",
    margin: { left: marginX, right: marginX },
    headStyles: {
      fillColor: EFISIENSI_COLORS.headerRgb,
      textColor: [0, 0, 0],
      fontStyle: "bold",
      fontSize: 8,
      halign: "center",
      valign: "middle",
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      cellPadding: 1.4,
    },
    bodyStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontSize: 7.6,
      halign: "center",
      valign: "middle",
      lineColor: [0, 0, 0],
      lineWidth: 0.2,
      cellPadding: 1.3,
    },
  };

  const writeTitle = (title: string, startY: number): number => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(title.toUpperCase(), pageWidth / 2, startY, { align: "center" });
    doc.setFontSize(9);
    doc.text(data.periode_label, pageWidth / 2, startY + 5, { align: "center" });
    doc.setFont("helvetica", "normal");
    return startY + 9;
  };

  // Tabel Efisiensi Kegiatan (per RO)
  doc.addPage();
  let y = 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.text(`${sectionNumber}.`, marginX, y);
  doc.text(sectionTitle, labelX, y);
  y = writeTitle(data.kegiatan.title, y + 8);

  autoTable(doc, {
    ...tableStyles,
    startY: y,
    head: pdfHead("KRO"),
    body: [
      ...data.kegiatan.rows.map((row) => pdfRow(row, row.kode || row.nama)),
      pdfSummaryRow("TOTAL", data.kegiatan.total, EFISIENSI_COLORS.totalRgb),
    ],
    columnStyles: columnStyles(KEGIATAN_COLUMN_WIDTHS, false),
  });

  // Tabel Efisiensi Indikator Kinerja (per IKSK, dikelompokkan per sasaran)
  doc.addPage();
  y = writeTitle(data.iksk.title, 14);
  autoTable(doc, {
    ...tableStyles,
    startY: y,
    head: pdfHead("Indikator"),
    body: [
      ...data.iksk.groups.flatMap((group) => [
        pdfSummaryRow(group.sasaran, group.summary, EFISIENSI_COLORS.sasaranRgb),
        ...group.rows.map((row) => pdfRow(row, row.nama)),
      ]),
      pdfSummaryRow("TOTAL", data.iksk.total, EFISIENSI_COLORS.totalRgb),
    ],
    columnStyles: columnStyles(IKSK_COLUMN_WIDTHS, true),
  });
}
