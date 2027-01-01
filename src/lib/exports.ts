"use client";

import writeXlsxFile, {
  type Cell,
  type Row,
} from "write-excel-file/universal-single-thread";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { cellToText, toCsv } from "./csv";

/* -------------------------------------------------------------------------- */
/* Formatting helpers                                                         */
/* -------------------------------------------------------------------------- */

function toFiniteNumber(value: number | string | null | undefined): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function formatPKR(value: number | string | null | undefined): string {
  return `PKR ${toFiniteNumber(value).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNum(value: number | string | null | undefined): string {
  return toFiniteNumber(value).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Escapes user data before it is interpolated into print/HTML documents. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return TENS[t] + (o ? " " + ONES[o] : "");
}

function threeDigits(n: number): string {
  if (n === 0) return "";
  const h = Math.floor(n / 100);
  const rem = n % 100;
  return (h ? ONES[h] + " Hundred" + (rem ? " " : "") : "") + twoDigits(rem);
}

/**
 * Converts an amount to words using the Pakistani/South Asian numbering system
 * (Crore, Lakh, Thousand, Hundred) and includes paisa for fractional amounts.
 */
export function amountInWords(numInput: number | string): string {
  const value = Math.abs(toFiniteNumber(numInput));
  const rupees = Math.floor(value);
  const paisa = Math.round((value - rupees) * 100);

  if (rupees === 0 && paisa === 0) return "Rupees Zero Only";

  const parts: string[] = [];
  if (rupees > 0) {
    const crore = Math.floor(rupees / 10000000);
    const lakh = Math.floor((rupees % 10000000) / 100000);
    const thousand = Math.floor((rupees % 100000) / 1000);
    const rest = rupees % 1000;

    if (crore > 0) parts.push(`${threeDigits(crore)} Crore`);
    if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
    if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
    if (rest > 0) parts.push(threeDigits(rest));
  }

  let words = `PKR ${parts.join(" ").replace(/\s+/g, " ").trim()}`;
  if (paisa > 0) words += ` and Paisa ${twoDigits(paisa)}`;
  return `${words} Only`;
}

/* -------------------------------------------------------------------------- */
/* Table exports                                                              */
/* -------------------------------------------------------------------------- */

export interface ExportColumn {
  key: string;
  label: string;
}

/**
 * Downloads an Excel workbook. Uses the maintained `write-excel-file` package
 * (the previously used `xlsx` build on npm is unmaintained and carries known
 * security advisories).
 */
export async function exportExcel(
  filename: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
): Promise<void> {
  const header: Row = columns.map(
    (column) =>
      ({
        value: column.label,
        fontWeight: "bold",
        backgroundColor: "#DCFCE7",
      }) satisfies Cell
  );

  const body: Row[] = rows.map((row) =>
    columns.map((column) => {
      const raw = row[column.key];
      if (typeof raw === "number" && Number.isFinite(raw)) return raw;
      return cellToText(raw);
    })
  );

  const widths = columns.map((column) => {
    const longest = rows.reduce(
      (max, row) => Math.max(max, cellToText(row[column.key]).length),
      column.label.length
    );
    return { width: Math.min(Math.max(longest + 3, 12), 45) };
  });

  const blob = await writeXlsxFile([header, ...body], {
    columns: widths,
    sheet: "Data",
  }).toBlob();

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${filename}.xlsx`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function safeCsvExportCell(value:unknown):string{const text=cellToText(value);return /^[\s]*[=+@-]/.test(text)&&!/^[-+]?\d+(?:\.\d+)?$/.test(text.trim())?"'"+text:text;}

export function importTemplateColumns(columns:ExportColumn[]):ExportColumn[]{return [{key:"exampleRow",label:"Example Row (leave blank for real data)"},...columns];}
export function downloadImportCSV(filename:string,columns:ExportColumn[],samples:Record<string,unknown>[]):void{downloadCSV(filename,importTemplateColumns(columns),samples.map(row=>({...row,exampleRow:"EXAMPLE"})));}
export async function downloadImportExcel(filename:string,columns:ExportColumn[],samples:Record<string,unknown>[]):Promise<void>{await exportExcel(filename,importTemplateColumns(columns),samples.map(row=>({...row,exampleRow:"EXAMPLE"})));}
export function downloadCSV(
  filename: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
): void {
  const grid = [
    columns.map((column) => column.label),
    ...rows.map((row) => columns.map((column) => safeCsvExportCell(row[column.key]))),
  ];
  const blob = new Blob([toCsv(grid)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${filename}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function resolveOrientation(
  columns: ExportColumn[],
  orientation?: "portrait" | "landscape"
): "portrait" | "landscape" {
  if (orientation) return orientation;
  return columns.length > 6 ? "landscape" : "portrait";
}

/**
 * PDF export with the same ink-light styling as the printed reports: pale header
 * wash, hairline grid, grey text — so long lists stay readable and cheap to print.
 */
export function exportPDF(
  title: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
  orientation?: "portrait" | "landscape"
): void {
  const doc = new jsPDF({
    orientation: resolveOrientation(columns, orientation),
    unit: "mm",
    format: "a4",
  });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Soft masthead: pale band + a single hairline rule instead of a dark fill.
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, pageWidth, 18, "F");
  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.5);
  doc.line(0, 18, pageWidth, 18);

  doc.setTextColor(15, 118, 110);
  doc.setFontSize(12);
  doc.text("Shauoor Welfare Society", 14, 8.5);
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8.5);
  doc.text(title, 14, 14);
  doc.text(`${rows.length} record(s) · ${new Date().toLocaleDateString()}`, pageWidth - 14, 14, {
    align: "right",
  });

  autoTable(doc, {
    startY: 23,
    head: [columns.map((column) => column.label)],
    body: rows.map((row) => columns.map((column) => cellToText(row[column.key]))),
    theme: "grid",
    styles: {
      fontSize: 7.6,
      cellPadding: 1.7,
      lineColor: [203, 213, 225],
      lineWidth: 0.1,
      textColor: [31, 41, 55],
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [30, 41, 59],
      fontStyle: "bold",
      lineColor: [203, 213, 225],
      lineWidth: 0.1,
    },
    alternateRowStyles: { fillColor: [251, 252, 253] },
    margin: { left: 12, right: 12 },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(100);
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - 12,
        doc.internal.pageSize.getHeight() - 6,
        { align: "right" }
      );
    },
  });

  doc.save(`${title.toLowerCase().replace(/\s+/g, "-")}.pdf`);
}

/* -------------------------------------------------------------------------- */
/* Print helpers                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Shared look for every printed document.
 *
 * Deliberately **ink-light**: text is dark grey rather than solid black, table
 * headers are a pale grey wash instead of a filled brand band, and every cell is
 * separated by a hairline grid so rows/columns stay readable in mono laser
 * printers without flooding the page with toner.
 */
const PRINT_THEME_CSS = `
  * { box-sizing: border-box; font-family: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", sans-serif; }
  body { margin: 0; padding: 16px 18px 24px; color: #1f2937; font-size: 11.5px; line-height: 1.45; background: #fff; }

  /* Screen-only action bar (never printed). */
  .toolbar { position: sticky; top: 0; z-index: 20; display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
             padding: 7px 10px; margin: -16px -18px 14px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }
  .toolbar .spacer { flex: 1; }
  .toolbar button { font: inherit; font-size: 11px; font-weight: 600; color: #0f766e; background: #fff;
                    border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 9px; cursor: pointer; }
  .toolbar button:hover:not(:disabled) { background: #f0fdfa; border-color: #99f6e4; }
  .toolbar button:disabled { opacity: .45; cursor: not-allowed; }
  .toolbar button.primary { background: #0f766e; border-color: #0f766e; color: #fff; }
  .toolbar .pos { font-size: 10.5px; font-weight: 700; color: #475569; padding: 0 4px; font-variant-numeric: tabular-nums; }

  /* Document head */
  .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px;
            border-bottom: 1.5px solid #0f766e; padding-bottom: 8px; margin-bottom: 12px; }
  .brand { font-size: 16px; font-weight: 700; color: #0f766e; letter-spacing: .2px; }
  .branch { font-size: 9.5px; color: #64748b; text-transform: uppercase; letter-spacing: .09em; margin-top: 1px; }
  .sub { font-size: 10.5px; color: #475569; }
  .doc-title { font-size: 13px; font-weight: 700; color: #334155; margin-top: 4px; }
  .doc-no { font-size: 13px; font-weight: 700; color: #1f2937; text-align: right; }
  .badge { display: inline-block; padding: 1px 8px; border: 1px solid #cbd5e1; border-radius: 999px;
           font-size: 9.5px; font-weight: 600; color: #334155; background: #f8fafc; text-transform: uppercase; letter-spacing: .05em; }

  /* Tables: hairline grid, pale header wash, zebra body */
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  thead th { background: #f1f5f9; color: #1e293b; font-size: 10px; font-weight: 700; text-transform: uppercase;
             letter-spacing: .05em; padding: 5px 7px; border: 1px solid #cbd5e1; text-align: left; vertical-align: middle; }
  tbody td { padding: 4.5px 7px; border: 1px solid #dde6ee; font-size: 11px; vertical-align: top; color: #1f2937; }
  tbody tr:nth-child(even) td { background: #fbfcfd; }
  tfoot td { border: 1px solid #cbd5e1; background: #f8fafc; font-weight: 700; padding: 5px 7px; }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  td.center, th.center { text-align: center; }
  td.mono { font-family: ui-monospace, "SFMono-Regular", Menlo, monospace; font-size: 10.5px; }

  /* Section cards + key/value grid */
  .box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 7px 9px; margin-bottom: 10px; overflow: hidden; }
  .box > .box-title { margin: -7px -9px 6px; padding: 5px 9px; background: #f8fafc; border-bottom: 1px solid #e8eef4;
                      font-size: 10px; font-weight: 700; color: #0f766e; text-transform: uppercase; letter-spacing: .07em; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .box > .grid { margin: 0 -9px -7px; }
  .kv { display: flex; gap: 6px; padding: 4px 9px; border-bottom: 1px solid #eef2f6; font-size: 11px; }
  .kv:nth-child(even) { border-left: 1px solid #eef2f6; }
  .k { min-width: 108px; color: #475569; font-weight: 600; }
  .kv > span:last-child { flex: 1; color: #111827; word-break: break-word; }
  .kv.wide { grid-column: 1 / -1; }

  /* Amount in words strip */
  .amount-words { border: 1px dashed #cbd5e1; border-radius: 6px; background: #fcfdfe;
                  padding: 6px 9px; font-size: 10.5px; margin: 8px 0; }
  .amount-words b { color: #1f2937; }

  /* Highlights & totals */
  .totals { display: flex; justify-content: flex-end; margin-top: 8px; }
  .totals td, .totals th { border: 1px solid #cbd5e1; padding: 5px 9px; }
  .grand { background: #f8fafc; font-weight: 700; }
  .note { font-size: 9.5px; color: #64748b; margin-top: 8px; }
  .stamp { border: 1px dashed #cbd5e1; border-radius: 6px; padding: 4px 8px; font-size: 9.5px; color: #475569; }

  /* Photo */
  .photo { width: 74px; height: 88px; object-fit: cover; border: 1px solid #cbd5e1; border-radius: 4px; }
  .photo-empty { width: 74px; height: 88px; border: 1px dashed #cbd5e1; border-radius: 4px;
                 display: flex; align-items: center; justify-content: center; font-size: 9px; color: #94a3b8; }

  /* Signatures */
  .sigs { display: flex; gap: 22px; margin-top: 26px; }
  .sig { flex: 1; border-top: 1px solid #94a3b8; padding-top: 4px; text-align: center; font-size: 9px; color: #475569; }

  /* Person sheets (one per printed record) */
  .sheet { display: none; }
  .sheet.active { display: block; }
  .sheet + .sheet.active { break-before: page; }

  @media print {
    body { padding: 0; }
    .no-print { display: none !important; }
    thead { display: table-header-group; }
    tfoot { display: table-row-group; }
    tr, .box, .kv { break-inside: avoid; }
  }
`;

/**
 * Opens the (still empty) print tab while the click is still a user gesture.
 *
 * WHY: browsers treat `window.open` after an `await` as a pop-up and block it.
 * Callers that must load data first reserve the tab here, then hand it to the
 * printer through `options.target`.
 */
export function reservePrintWindow(): Window | null {
  try {
    return window.open("", "_blank", "width=1024,height=768");
  } catch {
    return null;
  }
}

function renderPrintDocument(w:Window,title:string,css:string,html:string,script?:string,autoPrint=true){
  const parsed=new DOMParser().parseFromString(html,"text/html");
  parsed.querySelectorAll("script,iframe,object,embed,link").forEach(node=>node.remove());
  parsed.body.querySelectorAll("*").forEach(el=>{
    for(const attr of Array.from(el.attributes))if(/^on/i.test(attr.name))el.removeAttribute(attr.name);
  });
  const doc=w.document;
  doc.documentElement.lang="en";
  doc.head.replaceChildren();
  doc.title=title;
  const style=doc.createElement("style");style.textContent=css;doc.head.append(style);
  doc.body.replaceChildren(...Array.from(parsed.body.childNodes).map(node=>doc.importNode(node,true)));
  if(script){const trusted=doc.createElement("script");trusted.textContent=script;doc.body.append(trusted);}
  if(autoPrint){
    const ready=Promise.allSettled(Array.from(doc.images).map(img=>img.decode()));
    void Promise.race([ready,new Promise(resolve=>w.setTimeout(resolve,1500))]).then(()=>w.setTimeout(()=>{if(!w.closed)w.print();},150));
  }
}
function openPrintWindow(
  html: string,
  pageCss: string,
  extraCss = "",
  options: { script?: string; autoPrint?: boolean; target?: Window | null } = {}
): void {
  const w = options.target ?? window.open("", "_blank", "width=1024,height=768");
  if (!w) return;
  const autoPrint = options.autoPrint !== false;
  renderPrintDocument(w,"Print — Shauoor Welfare Society",`@page { ${pageCss} }
${PRINT_THEME_CSS}
${extraCss}`,html,options.script,autoPrint);
}

/** Page CSS + compact overrides for the smaller A5 leaflet size. */
const PAPER_A5_CSS = `
  body { padding: 4px; font-size: 9px; }
  .header { padding-bottom: 5px; margin-bottom: 7px; border-bottom-width: 1px; }
  .brand { font-size: 13px; }
  .branch, .sub { font-size: 8px; }
  .doc-title { font-size: 10.5px; }
  table { margin-top: 4px; }
  thead th { padding: 3px 4px; font-size: 8px; }
  tbody td, tfoot td { padding: 3px 4px; font-size: 8.5px; }
  .box { margin-bottom: 6px; }
  .box > .box-title { padding: 3px 6px; font-size: 8.5px; }
  .kv { font-size: 8.5px; padding: 3px 6px; }
  .k { min-width: 76px; }
  .sigs { margin-top: 16px; gap: 12px; }
  .sig { font-size: 7.5px; padding-top: 2px; }
  .photo, .photo-empty { width: 54px; height: 64px; }
`;

export type PrintPaper = "A4" | "A5";

function pageCssFor(paper: PrintPaper, orientation: "portrait" | "landscape"): string {
  return paper === "A5"
    ? `size: A5 ${orientation}; margin: 6mm;`
    : `size: A4 ${orientation}; margin: 12mm;`;
}

/**
 * Plain A4/A5 list print — header, record count, hairline grid table.
 * Colours stay pale so a long register does not drain the toner cartridge.
 */
export function printA4(
  title: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
  orientation?: "portrait" | "landscape"
): void {
  const th = columns
    .map((column) => `<th>${escapeHtml(column.label)}</th>`)
    .join("");
  const trs = rows
    .map(
      (row) =>
        `<tr>${columns
          .map((column) => `<td>${escapeHtml(cellToText(row[column.key]))}</td>`)
          .join("")}</tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="branch">NGO ERP · Register Print</div>
        <div class="doc-title">${escapeHtml(title)}</div>
      </div>
      <div class="doc-no">
        <span class="badge">${rows.length} record(s)</span>
        <div class="sub">Printed: ${escapeHtml(new Date().toLocaleString())}</div>
      </div>
    </div>
    <table>
      <thead><tr>${th}</tr></thead>
      <tbody>${trs || `<tr><td class="center" colspan="${columns.length}">No records</td></tr>`}</tbody>
    </table>
    <div class="note">Generated by Shauoor Welfare Society ERP · ${escapeHtml(
      orientation ? `A4 ${orientation}` : "auto orientation"
    )} · columns: ${columns.length}</div>
  `;
  openPrintWindow(
    html,
    `size: A4 ${resolveOrientation(columns, orientation)}; margin: 10mm;`
  );
}

/**
 * Generic statement / report printer used by the ledgers, HRM reports and the
 * payroll sheets.
 *
 * Supports A4 & A5, portrait or landscape, an optional key/value meta block,
 * per-column alignment, a totals row, a footer note and the usual signature
 * strip — so every report in the ERP prints consistently.
 */
export interface PrintReportColumn {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
}

export interface PrintReportOptions {
  title: string;
  subtitle?: string;
  meta?: Array<{ label: string; value: string }>;
  columns: PrintReportColumn[];
  rows: Array<Record<string, string | number | null | undefined>>;
  totals?: Record<string, string | number | null | undefined>;
  footerNote?: string;
  signatures?: string[];
  paper?: PrintPaper;
  orientation?: "portrait" | "landscape";
}

export function printReport(options: PrintReportOptions): void {
  const paper = options.paper ?? "A4";
  const orientation = options.orientation ?? (paper === "A5" ? "portrait" : "portrait");

  const alignClass = (align?: string) =>
    align === "right" ? ' class="num"' : align === "center" ? ' class="center"' : "";

  const th = options.columns
    .map((column) => `<th${alignClass(column.align)}>${escapeHtml(column.label)}</th>`)
    .join("");

  const trs = options.rows
    .map(
      (row) =>
        `<tr>${options.columns
          .map((column) => `<td${alignClass(column.align)}>${escapeHtml(row[column.key] ?? "")}</td>`)
          .join("")}</tr>`
    )
    .join("");

  const totalsRow = options.totals
    ? `<tr class="total-row">${options.columns
        .map(
          (column) =>
            `<td${alignClass(column.align)}><strong>${escapeHtml(
              options.totals?.[column.key] ?? ""
            )}</strong></td>`
        )
        .join("")}</tr>`
    : "";

  const meta = options.meta?.length
    ? `<div class="box"><div class="grid">${options.meta
        .map(
          (item) =>
            `<div class="kv"><span class="k">${escapeHtml(item.label)}</span><span>${escapeHtml(
              item.value
            )}</span></div>`
        )
        .join("")}</div></div>`
    : "";

  const signatures = (options.signatures ?? ["Prepared by", "Checked by", "Approved by"])
    .map((label) => `<div class="sig">${escapeHtml(label)}</div>`)
    .join("");

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="branch">NGO ERP · Report</div>
        <div class="doc-title">${escapeHtml(options.title)}</div>
        ${options.subtitle ? `<div class="sub">${escapeHtml(options.subtitle)}</div>` : ""}
      </div>
      <div class="doc-no">
        <span class="badge">${options.rows.length} record(s)</span>
        <div class="sub">Printed: ${escapeHtml(new Date().toLocaleString())}</div>
        <div class="sub">Paper: ${paper} ${orientation}</div>
      </div>
    </div>
    ${meta}
    <table>
      <thead><tr>${th}</tr></thead>
      <tbody>${trs || `<tr><td colspan="${options.columns.length}" class="center">No records</td></tr>`}</tbody>
      ${totalsRow ? `<tfoot>${totalsRow}</tfoot>` : ""}
    </table>
    ${options.footerNote ? `<p class="note">${escapeHtml(options.footerNote)}</p>` : ""}
    <div class="sigs">${signatures}</div>
  `;

  openPrintWindow(
    html,
    pageCssFor(paper, orientation),
    `${paper === "A5" ? PAPER_A5_CSS : ""}
     tfoot .total-row td { background: #f1f5f9; border-top: 1.5px solid #94a3b8; font-size: 11px; }
    `
  );
}

export function printThermal(
  title: string,
  lines: Array<{ label: string; value: string }>,
  footer?: string
): void {
  const w = window.open("", "_blank", "width=360,height=640");
  if (!w) return;
  const rowsHtml = lines
    .map(
      (line) =>
        `<div style="display:flex;justify-content:space-between;margin:4px 0;"><span>${escapeHtml(
          line.label
        )}</span><span style="font-weight:bold;">${escapeHtml(line.value)}</span></div>`
    )
    .join("");
  renderPrintDocument(w,title,`@page { size: 80mm auto; margin: 4mm; }
    body { font-family: 'Courier New', monospace; width: 72mm; margin: 0 auto; font-size: 11px; color: #000; }
    hr { border: none; border-top: 1px dashed #000; margin: 8px 0; }`,`
    <div style="text-align:center;font-weight:bold;font-size:13px;">SHAUOOR WELFARE SOCIETY</div>
    <div style="text-align:center;font-size:10px;">${escapeHtml(title)}</div>
    <hr/>${rowsHtml}<hr/>
    <div style="text-align:center;font-size:10px;">${escapeHtml(footer||"Thank you for supporting humanity.")}</div>`);
}

/** Raw foreign-key field → the row key holding its human-readable name. */
const FK_NAME_KEYS: Record<string, string> = {
  countryId: "countryName",
  provinceId: "provinceName",
  districtId: "districtName",
  cityId: "cityName",
  areaId: "areaName",
};

/**
 * Name key for a foreign-key field (`countryId` → `countryName`,
 * `caseCoordinatorId` → `caseCoordinatorName`).
 */
export function foreignNameKey(key: string): string {
  if (FK_NAME_KEYS[key]) return FK_NAME_KEYS[key];
  return key.length > 2 && key.endsWith("Id") ? `${key.slice(0, -2)}Name` : "";
}

/**
 * Row key that holds the human-readable value of a foreign key, if the row has
 * one (`countryId` → `countryName`, `caseCoordinatorId` → `caseCoordinator`).
 * Returns "" when the id is all the row carries.
 */
export function fkLabelKey(row: Record<string, unknown>, key: string): string {
  const nameKey = foreignNameKey(key);
  if (!nameKey) return "";
  if (nameKey in row) return nameKey;
  const base = key.slice(0, -2);
  return base in row ? base : "";
}

/**
 * Printable value of one person field.
 *
 * WHY: persons store foreign keys (`countryId`, `cityId`, …). A printed form must
 * show "Pakistan" / "Lahore", never the numeric id, so a `…Id` field resolves to
 * its `…Name` sibling (falling back to a denormalised label of the same name)
 * and prints "-" when nothing resolves.
 */
export function personFieldValue(
  person: Record<string, unknown>,
  key: string
): string {
  const nameKey = foreignNameKey(key);
  if (!nameKey) return cellToText(person[key]);

  const labelKey = fkLabelKey(person, key);
  if (!labelKey) return "";
  const value = cellToText(person[labelKey]);
  return /^\d+$/.test(value) ? "" : value;
}

/** Fields that read badly in a half-width cell (addresses, free text). */
const WIDE_PERSON_FIELDS = /address|remarks|history|note|reason|description/i;

/** One printable record, plus the "n of m" label shown in the toolbar. */
export interface PersonPrintEntry {
  record: Record<string, unknown>;
  position?: string;
}

/**
 * Registration form for a donor or donee.
 *
 * Layout: branded head with photo + registration number, one card per form
 * section (hairline grid, ink-light labels), amount-free two-column key/value
 * pairs and a four-way signature strip.
 *
 * The print window is interactive: when several records are supplied (the
 * current one plus its neighbours) a screen-only toolbar offers
 * Previous / Next navigation inside the same window, an **Edit** button that
 * asks the ERP to open that record in its edit form, and Print / Close.
 */
export function printPersonForm(
  kind: "Donor" | "Donee",
  target: PersonPrintEntry[] | Record<string, unknown>,
  sections: Array<{ title: string; fields: Array<{ label: string; key: string }> }>,
  options: { editable?: boolean; paper?: PrintPaper; startIndex?: number } = {}
): void {
  const entries: PersonPrintEntry[] = Array.isArray(target)
    ? target
    : [{ record: target }];
  if (entries.length === 0) return;

  const startIndex = Math.max(0, Math.min(entries.length - 1, options.startIndex ?? 0));

  const paper: PrintPaper = options.paper === "A5" ? "A5" : "A4";

  const sheetFor = (entry: PersonPrintEntry, index: number) => {
    const person = entry.record;
    const registrationNo = cellToText(
      person.membershipNo || person.registeredNo || person.id
    );

    const cards = sections
      .map((sec) => {
        const items = sec.fields
          .map((field) => {
            const value = personFieldValue(person, field.key) || "—";
            const wide = WIDE_PERSON_FIELDS.test(field.key) || field.label.length > 26;
            return `<div class="kv${wide ? " wide" : ""}"><span class="k">${escapeHtml(
              field.label
            )}</span><span>${escapeHtml(value)}</span></div>`;
          })
          .join("");
        if (!items) return "";
        return `<div class="box"><div class="box-title">${escapeHtml(
          sec.title
        )}</div><div class="grid">${items}</div></div>`;
      })
      .join("");

    const picture = person.pictureUrl
      ? `<img class="photo" src="${escapeHtml(String(person.pictureUrl))}" alt="" />`
      : `<div class="photo-empty">PHOTO</div>`;

    return `<section class="sheet${index === startIndex ? " active" : ""}"
        data-record-id="${escapeHtml(cellToText(person.id))}"
        data-position="${escapeHtml(entry.position ?? `${index + 1} of ${entries.length}`)}">
      <div class="header">
        <div>
          <div class="brand">Shauoor Welfare Society</div>
          <div class="branch">NGO ERP · Donations &amp; Welfare</div>
          <div class="doc-title">${escapeHtml(kind)} Registration &amp; Verification Form</div>
          <div class="sub">Reg No: <b>${escapeHtml(registrationNo)}</b> · Status: ${escapeHtml(
            cellToText(person.status) || (person.portalActive ? "Active" : "—")
          )}</div>
        </div>
        <div style="display:flex;align-items:flex-start;gap:10px;text-align:right;">
          <div>
            <span class="badge">${escapeHtml(kind)}</span>
            <div class="sub">Printed: ${escapeHtml(
              new Date().toLocaleDateString()
            )}</div>
            <div class="sub">Form ID: ${escapeHtml(cellToText(person.id))}</div>
          </div>
          ${picture}
        </div>
      </div>
      ${cards}
      <div class="note">
        This form is generated from the Shauoor Welfare Society ERP. Please verify the CNIC, address and
        beneficiary details before signing; corrections must be recorded in the system.
      </div>
      <div class="sigs">
        <div class="sig">Applicant / ${escapeHtml(kind)} Signature</div>
        <div class="sig">Field Coordinator</div>
        <div class="sig">Verification Officer</div>
        <div class="sig">Authorized Signatory</div>
      </div>
    </section>`;
  };

  const sheets = entries.map(sheetFor).join("");

  const multi = entries.length > 1;
  const toolbar = `<div class="toolbar no-print">
      <button type="button" data-nav="prev"${multi ? "" : " disabled"}>◀ Previous</button>
      <span class="pos" id="print-pos">${escapeHtml(
        entries[startIndex].position ?? `${startIndex + 1} of ${entries.length}`
      )}</span>
      <button type="button" data-nav="next"${multi ? "" : " disabled"}>Next ▶</button>
      <span class="spacer"></span>
      ${
        options.editable
          ? '<button type="button" id="print-edit">✎ Edit this record</button>'
          : ""
      }
      <button type="button" class="primary" id="print-now">🖨 Print</button>
      <button type="button" id="print-close">Close</button>
    </div>`;

  const script = `
    (function () {
      var sheets = Array.prototype.slice.call(document.querySelectorAll(".sheet"));
      var current = ${startIndex};
      function show(next) {
        if (!sheets.length) return;
        current = Math.max(0, Math.min(sheets.length - 1, next));
        sheets.forEach(function (sheet, index) {
          sheet.classList.toggle("active", index === current);
        });
        document.querySelectorAll("[data-nav]").forEach(function (button) {
          var dir = button.getAttribute("data-nav");
          button.disabled = (dir === "prev" && current === 0) || (dir === "next" && current === sheets.length - 1);
        });
        var pos = document.getElementById("print-pos");
        if (pos) pos.textContent = sheets[current].getAttribute("data-position") || "";
        window.scrollTo(0, 0);
      }
      document.querySelectorAll("[data-nav]").forEach(function (button) {
        button.addEventListener("click", function () {
          var dir = button.getAttribute("data-nav");
          show(dir === "prev" ? current - 1 : current + 1);
        });
      });
      var edit = document.getElementById("print-edit");
      if (edit) {
        edit.addEventListener("click", function () {
          var sheet = sheets[current];
          if (!sheet) return;
          var id = Number(sheet.getAttribute("data-record-id"));
          if (window.opener && id) {
            window.opener.postMessage({ type: "shauoor:print-edit", id: id }, ${JSON.stringify(window.location.origin)});
          }
        });
      }
      var printBtn = document.getElementById("print-now");
      if (printBtn) printBtn.addEventListener("click", function () { window.print(); });
      var closeBtn = document.getElementById("print-close");
      if (closeBtn) closeBtn.addEventListener("click", function () { window.close(); });
      show(${startIndex});
    })();`;

  openPrintWindow(toolbar + sheets, pageCssFor(paper, "portrait"), paper === "A5" ? PAPER_A5_CSS : "", {
    autoPrint: false,
    script,
  });
}

export function printVoucherA4(voucher: {
  voucherNo: string;
  voucherType: string;
  voucherDate: string;
  narration: string;
  totalDebit: number;
  totalCredit: number;
  status: string;
  lines: Array<{
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
    narration: string;
    partnerName?: string;
    analyticalText?: string;
  }>;
}, options: { paper?: PrintPaper } = {}): void {
  const paper: PrintPaper = options.paper === "A5" ? "A5" : "A4";
  const rows = voucher.lines
    .map(
      (line, index) => `
      <tr>
        <td>${index + 1}</td>
        <td><strong>${escapeHtml(line.accountCode)}</strong> — ${escapeHtml(line.accountName)}${
          line.partnerName
            ? `<br/><span class="sub">Partner: ${escapeHtml(line.partnerName)}</span>`
            : ""
        }</td>
        <td>${escapeHtml(line.narration)}${
          line.analyticalText
            ? `<br/><span class="sub">${escapeHtml(line.analyticalText)}</span>`
            : ""
        }</td>
        <td class="num">${line.debit > 0 ? formatNum(line.debit) : "-"}</td>
        <td class="num">${line.credit > 0 ? formatNum(line.credit) : "-"}</td>
      </tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="branch">NGO ERP · Accounting</div>
        <div class="doc-title">Double-Entry Accounting Voucher (${escapeHtml(
          voucher.voucherType
        )})</div>
      </div>
      <div class="doc-no">
        <div>${escapeHtml(voucher.voucherNo)}</div>
        <div class="sub">Date: ${escapeHtml(voucher.voucherDate)}</div>
        <div class="sub">Status: <span class="badge">${escapeHtml(
          voucher.status.toUpperCase()
        )}</span></div>
      </div>
    </div>
    <div class="box">
      <div class="kv"><span class="k">Narration:</span><span>${escapeHtml(
        voucher.narration || "-"
      )}</span></div>
      <div class="kv" style="margin-top:4px;"><span class="k">Amount in Words:</span><span><strong>${escapeHtml(
        amountInWords(voucher.totalDebit)
      )}</strong></span></div>
    </div>
    <table>
      <thead><tr><th>#</th><th>Account</th><th>Description & Cost Center</th><th class="num">Debit (PKR)</th><th class="num">Credit (PKR)</th></tr></thead>
      <tbody>
        ${rows}
        <tr style="font-weight:700;background:#f1f5f9;border-top:1.5px solid #94a3b8;">
          <td colspan="3" style="text-align:right;">TOTAL</td>
          <td class="num">${formatNum(voucher.totalDebit)}</td>
          <td class="num">${formatNum(voucher.totalCredit)}</td>
        </tr>
      </tbody>
    </table>
    <div class="sigs">
      <div class="sig">Prepared By</div>
      <div class="sig">Checked By (Accounts)</div>
      <div class="sig">Approved By (Director)</div>
    </div>
  `;
  openPrintWindow(
    html,
    pageCssFor(paper, "portrait"),
    paper === "A5" ? PAPER_A5_CSS : ""
  );
}

/**
 * Official A4/A5 donation receipt.
 *
 * Ink-light layout: pale head rule, hairline grid, amount in words, month-wise
 * distribution and a three-way signature strip. Renders as a preview with a
 * print/close toolbar so the operator can check it before sending to the printer.
 */
const MONTH_LABELS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** `2026-03` (or an already formatted label) → `Mar 2026`. */
export function formatMonthKey(monthKey?: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey ?? ""));
  if (!match) return String(monthKey ?? "");
  return `${MONTH_LABELS[Number(match[2]) - 1] ?? match[2]} ${match[1]}`;
}

export function printReceiptA4(receipt: {
  receiptNo: string;
  receiptDate: string;
  donationDate: string;
  donorName: string;
  donorPhone?: string;
  restrictFund: boolean;
  fundName?: string;
  voucherNo?: string;
  instrumentNo?: string;
  totalAmount: number;
  remarks?: string;
  purpose?: string;
  adminSharePercent?: number;
  adminShareAmount?: number;
  programAmount?: number;
  lines: Array<{
    doneeName?: string;
    category?: string;
    amount: number;
    fromDate: string;
    toDate: string;
    remarks?: string;
  }>;
  distributions: Array<{
    monthLabel: string;
    doneeName?: string;
    amount: number;
    disbursedAmount?: number;
  }>;
}, options: { paper?: PrintPaper; target?: Window | null } = {}): void {
  const paper: PrintPaper = options.paper === "A5" ? "A5" : "A4";
  const lines = receipt.lines ?? [];
  const distributions = receipt.distributions ?? [];
  const isNgoPurpose = (receipt.purpose || "Program") === "NGO Operations";
  const adminShare = Number(receipt.adminShareAmount || 0);
  const programAmount = Number(
    receipt.programAmount !== undefined
      ? receipt.programAmount
      : receipt.totalAmount - adminShare
  );

  const lineRows = lines.length
    ? lines
        .map(
          (line, index) => `<tr>
        <td class="center">${index + 1}</td>
        <td>${escapeHtml(line.doneeName || "General Welfare")}</td>
        <td>${escapeHtml(line.category || "—")}</td>
        <td>${escapeHtml(line.fromDate || "—")} → ${escapeHtml(line.toDate || "—")}</td>
        <td>${escapeHtml(line.remarks || "")}</td>
        <td class="num">${formatNum(line.amount)}</td>
      </tr>`
        )
        .join("")
    : `<tr><td class="center" colspan="6">No beneficiary lines recorded on this receipt.</td></tr>`;

  const distTotal = distributions.reduce((sum, dist) => sum + Number(dist.amount || 0), 0);
  const distRows = distributions
    .map(
      (dist) => `<tr>
      <td>${escapeHtml(formatMonthKey(dist.monthLabel))}</td>
      <td>${escapeHtml(dist.doneeName || "General Welfare")}</td>
      <td class="num">${formatNum(dist.amount)}</td>
      <td class="num">${dist.disbursedAmount === undefined ? "—" : formatNum(dist.disbursedAmount)}</td>
    </tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="branch">NGO ERP · Donations</div>
        <div class="doc-title">Official Donation Receipt</div>
        <div class="sub">${escapeHtml(receipt.restrictFund ? "Restricted donation" : "Unrestricted donation")}${
          receipt.restrictFund && receipt.fundName ? ` · ${escapeHtml(receipt.fundName)}` : ""
        }</div>
      </div>
      <div class="doc-no">
        <div>${escapeHtml(receipt.receiptNo)}</div>
        <div class="sub">Receipt date: ${escapeHtml(receipt.receiptDate)}</div>
        <div class="sub">Voucher: ${escapeHtml(receipt.voucherNo || "—")}</div>
      </div>
    </div>

    <div class="box">
      <div class="box-title">Donor &amp; Payment Details</div>
      <div class="grid">
        <div class="kv"><span class="k">Donor</span><span>${escapeHtml(receipt.donorName)}</span></div>
        <div class="kv"><span class="k">Contact</span><span>${escapeHtml(receipt.donorPhone || "—")}</span></div>
        <div class="kv"><span class="k">Donation date</span><span>${escapeHtml(receipt.donationDate)}</span></div>
        <div class="kv"><span class="k">Instrument ref</span><span>${escapeHtml(receipt.instrumentNo || "Cash")}</span></div>
        <div class="kv"><span class="k">Fund</span><span>${escapeHtml(
          receipt.restrictFund ? receipt.fundName || "Restricted" : "General Welfare"
        )}</span></div>
        <div class="kv"><span class="k">Beneficiary lines</span><span>${lines.length}</span></div>
      </div>
    </div>

    ${
      isNgoPurpose || adminShare > 0
        ? `<div class="box">
             <div class="box-title">How this donation is used</div>
             <div class="grid">
               ${
                 isNgoPurpose
                   ? `<div class="kv"><span class="k">Purpose</span><span>NGO operations &amp; running costs</span></div>`
                   : `<div class="kv"><span class="k">Purpose</span><span>Beneficiary support${
                       adminShare > 0
                         ? ` · NGO share ${escapeHtml(String(receipt.adminSharePercent ?? 0))}%`
                         : ""
                     }</span></div>`
               }
               ${
                 adminShare > 0
                   ? `<div class="kv"><span class="k">NGO operations</span><span>PKR ${formatNum(adminShare)}</span></div>
                      <div class="kv"><span class="k">To beneficiaries</span><span>PKR ${formatNum(programAmount)}</span></div>`
                   : ""
               }
             </div>
           </div>`
        : ""
    }

    <div class="amount-words">
      Received with thanks the sum of <b>${escapeHtml(amountInWords(receipt.totalAmount))}</b>
      <span class="sub">(PKR ${formatNum(receipt.totalAmount)})</span>
    </div>

    <table>
      <thead>
        <tr>
          <th class="center" style="width:34px;">#</th>
          <th>Beneficiary</th>
          <th>Category</th>
          <th>Support period</th>
          <th>Remarks</th>
          <th class="num">Amount (PKR)</th>
        </tr>
      </thead>
      <tbody>${lineRows}</tbody>
      <tfoot>
        <tr>
          <td colspan="5" class="num">Total donated</td>
          <td class="num">${formatNum(receipt.totalAmount)}</td>
        </tr>
      </tfoot>
    </table>

    ${
      distributions.length > 0
        ? `<div class="box" style="margin-top:10px;">
             <div class="box-title">Month-wise release schedule</div>
             <table>
               <thead><tr><th>Month</th><th>Beneficiary</th><th class="num">Allocated (PKR)</th><th class="num">Released (PKR)</th></tr></thead>
               <tbody>${distRows}</tbody>
               <tfoot><tr><td colspan="2" class="num">Total to be released</td><td class="num">${formatNum(
                 distTotal
               )}</td><td class="num">${formatNum(
                 distributions.reduce((sum, dist) => sum + Number(dist.disbursedAmount || 0), 0)
               )}</td></tr></tfoot>
             </table>
           </div>`
        : ""
    }

    ${receipt.remarks ? `<div class="note">Remarks: ${escapeHtml(receipt.remarks)}</div>` : ""}
    <div class="note">
      This receipt is computer generated from the Shauoor Welfare Society ERP and is valid without a
      manual signature when stamped by the organisation.
    </div>
    <div class="sigs">
      <div class="sig">Donor Signature</div>
      <div class="sig">Cashier / Accounts</div>
      <div class="sig">Authorized Signatory</div>
    </div>
  `;

  openPrintWindow(
    toolbarHtml("Print Receipt") + html,
    pageCssFor(paper, "portrait"),
    paper === "A5" ? PAPER_A5_CSS : "",
    { autoPrint: true, target: options.target }
  );
}

/**
 * Welfare disbursement batch sheet (A4/A5 landscape).
 *
 * One hairline-grid row per paid beneficiary, printed total with amount in
 * words, and the three workflow signatures — all in the same ink-light palette
 * as the rest of the ERP documents.
 */
export function printDisbursementA4(batch: {
  batchNo: string;
  title: string;
  batchDate: string;
  programName?: string;
  voucherNo?: string;
  status: string;
  totalAmount: number;
  lines: Array<{
    receiptNo?: string;
    donorName?: string;
    doneeName?: string;
    doneeCategory?: string;
    programName?: string;
    /** `YYYY-MM` of the receipt's schedule this line settles. */
    monthKey?: string;
    paidAmount: number;
  }>;
}, options: { paper?: PrintPaper; target?: Window | null } = {}): void {
  const paper: PrintPaper = options.paper === "A5" ? "A5" : "A4";
  const lines = batch.lines ?? [];
  const paidTotal = lines.reduce((sum, line) => sum + Number(line.paidAmount || 0), 0);

  const rows = lines.length
    ? lines
        .map(
          (line, index) => `<tr>
        <td class="center">${index + 1}</td>
        <td class="mono">${escapeHtml(line.receiptNo || "—")}</td>
        <td>${escapeHtml(formatMonthKey(line.monthKey) || "—")}</td>
        <td>${escapeHtml(line.donorName || "—")}</td>
        <td>${escapeHtml(line.doneeName || "General Welfare")}</td>
        <td>${escapeHtml(line.doneeCategory || "—")}</td>
        <td>${escapeHtml(line.programName || "—")}</td>
        <td class="num">${formatNum(line.paidAmount)}</td>
      </tr>`
        )
        .join("")
    : `<tr><td class="center" colspan="8">No beneficiary lines recorded on this batch.</td></tr>`;

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="branch">NGO ERP · Disbursements</div>
        <div class="doc-title">Welfare Disbursement Batch Sheet</div>
        <div class="sub">${escapeHtml(batch.title)}</div>
      </div>
      <div class="doc-no">
        <div>${escapeHtml(batch.batchNo)}</div>
        <div class="sub">Date: ${escapeHtml(batch.batchDate)}</div>
        <div class="sub">Status: <span class="badge">${escapeHtml(batch.status.toUpperCase())}</span></div>
        <div class="sub">Voucher: ${escapeHtml(batch.voucherNo || "—")}</div>
      </div>
    </div>

    <div class="box">
      <div class="box-title">Batch Summary</div>
      <div class="grid">
        <div class="kv"><span class="k">Fund / program</span><span>${escapeHtml(
          batch.programName || "General Welfare"
        )}</span></div>
        <div class="kv"><span class="k">Beneficiary lines</span><span>${lines.length}</span></div>
        <div class="kv"><span class="k">Total paid</span><span>PKR ${formatNum(
          batch.totalAmount || paidTotal
        )}</span></div>
        <div class="kv"><span class="k">Payment voucher</span><span>${escapeHtml(
          batch.voucherNo || "Not posted yet"
        )}</span></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="center" style="width:34px;">#</th>
          <th style="width:120px;">Receipt ref</th>
          <th style="width:90px;">Month</th>
          <th>Donor</th>
          <th>Donee / beneficiary</th>
          <th style="width:110px;">Category</th>
          <th>Program</th>
          <th class="num" style="width:110px;">Paid (PKR)</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr>
          <td colspan="7" class="num">Total disbursed — ${escapeHtml(
            amountInWords(batch.totalAmount || paidTotal)
          )}</td>
          <td class="num">${formatNum(batch.totalAmount || paidTotal)}</td>
        </tr>
      </tfoot>
    </table>

    <div class="note">
      Payments listed above are recorded against the receipt references shown. Keep this sheet with the
      signed payment voucher for audit.
    </div>
    <div class="sigs">
      <div class="sig">Generated By</div>
      <div class="sig">Approved By</div>
      <div class="sig">Proceeded / Paid By</div>
      <div class="sig">Receiver / Beneficiary Representative</div>
    </div>
  `;

  openPrintWindow(
    toolbarHtml("Print Batch Sheet") + html,
    paper === "A5" ? "size: A5 landscape; margin: 6mm;" : "size: A4 landscape; margin: 10mm;",
    paper === "A5" ? PAPER_A5_CSS : "",
    { autoPrint: true, target: options.target }
  );
}

/** Small screen-only toolbar shared by the single-document prints. */
function toolbarHtml(printLabel: string): string {
  return `<div class="toolbar no-print">
      <span class="pos">Preview</span>
      <span class="spacer"></span>
      <button type="button" class="primary" onclick="window.print()">🖨 ${escapeHtml(
        printLabel
      )}</button>
      <button type="button" onclick="window.close()">Close</button>
    </div>`;
}
