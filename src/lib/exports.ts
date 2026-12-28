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

export function downloadCSV(
  filename: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
): void {
  const grid = [
    columns.map((column) => column.label),
    ...rows.map((row) => columns.map((column) => cellToText(row[column.key]))),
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
  doc.setFillColor(6, 95, 70);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 20, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text("Shauoor Welfare Society", 14, 9);
  doc.setFontSize(9);
  doc.text(title, 14, 15);
  doc.text(
    `Generated: ${new Date().toLocaleDateString()}`,
    doc.internal.pageSize.getWidth() - 50,
    15
  );

  autoTable(doc, {
    startY: 25,
    head: [columns.map((column) => column.label)],
    body: rows.map((row) => columns.map((column) => cellToText(row[column.key]))),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [6, 95, 70], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(100);
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        doc.internal.pageSize.getWidth() - 32,
        doc.internal.pageSize.getHeight() - 8
      );
    },
  });

  doc.save(`${title.toLowerCase().replace(/\s+/g, "-")}.pdf`);
}

/* -------------------------------------------------------------------------- */
/* Print helpers                                                              */
/* -------------------------------------------------------------------------- */

function openPrintWindow(html: string, pageCss: string, extraCss = ""): void {
  const w = window.open("", "_blank", "width=1024,height=768");
  if (!w) return;
  w.document.write(`<!DOCTYPE html>
  <html>
    <head>
      <title>Print — Shauoor Welfare Society</title>
      <style>
        @page { ${pageCss} }
        * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
        body { margin: 0; padding: 16px; color: #0f172a; font-size: 12px; }
        .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #065f46; padding-bottom: 10px; margin-bottom: 14px; }
        .brand { font-size: 18px; font-weight: 700; color: #065f46; }
        .sub { font-size: 11px; color: #475569; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { background: #065f46; color: #fff; text-align: left; padding: 6px 8px; font-size: 11px; }
        td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; font-size: 11px; vertical-align: top; }
        tr:nth-child(even) td { background: #f8fafc; }
        .num { text-align: right; font-variant-numeric: tabular-nums; }
        .sigs { display: flex; justify-content: space-between; margin-top: 40px; gap: 24px; }
        .sig { flex: 1; border-top: 1px solid #334155; padding-top: 4px; text-align: center; font-size: 10px; color: #475569; }
        .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; margin-bottom: 12px; }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 16px; }
        .kv { display: flex; gap: 6px; font-size: 11px; }
        .k { font-weight: 600; color: #334155; min-width: 120px; }
        @media print { body { padding: 0; } }
        ${extraCss}
      </style>
    </head>
    <body>${html}</body>
    <script>window.onload = () => { setTimeout(() => { window.print(); }, 250); };</script>
  </html>`);
  w.document.close();
}

/** Page CSS + compact overrides for the smaller A5 leaflet size. */
const PAPER_A5_CSS = `
  body { padding: 8px; font-size: 9px; }
  .header { padding-bottom: 5px; margin-bottom: 7px; border-bottom-width: 1px; }
  .brand { font-size: 13px; }
  .sub { font-size: 8px; }
  table { margin-top: 4px; }
  th { padding: 3px 4px; font-size: 8.5px; }
  td { padding: 3px 4px; font-size: 8.5px; }
  .box { padding: 6px 7px; margin-bottom: 6px; }
  .grid { gap: 4px 10px; }
  .kv { font-size: 8.5px; }
  .k { min-width: 86px; }
  .sigs { margin-top: 18px; gap: 14px; }
  .sig { font-size: 8px; padding-top: 2px; }
`;

export type PrintPaper = "A4" | "A5";

function pageCssFor(paper: PrintPaper, orientation: "portrait" | "landscape"): string {
  return paper === "A5"
    ? `size: A5 ${orientation}; margin: 6mm;`
    : `size: A4 ${orientation}; margin: 12mm;`;
}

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
        <div class="sub">${escapeHtml(title)}</div>
      </div>
      <div class="sub">Printed: ${escapeHtml(new Date().toLocaleString())}</div>
    </div>
    <table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>
  `;
  openPrintWindow(
    html,
    `size: A4 ${resolveOrientation(columns, orientation)}; margin: 12mm;`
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
        <div class="sub">${escapeHtml(options.title)}</div>
        ${options.subtitle ? `<div class="sub">${escapeHtml(options.subtitle)}</div>` : ""}
      </div>
      <div class="sub">
        Printed: ${escapeHtml(new Date().toLocaleString())}<br />
        Paper: ${paper} ${orientation}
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
     .center { text-align: center; }
     tfoot .total-row td { border-top: 2px solid #065f46; background: #ecfdf5; font-size: 11px; }
     .note { font-size: 10px; color: #475569; margin-top: 10px; }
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
  w.document.write(`<!DOCTYPE html>
  <html><head><title>${escapeHtml(title)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body { font-family: 'Courier New', monospace; width: 72mm; margin: 0 auto; font-size: 11px; color: #000; }
    hr { border: none; border-top: 1px dashed #000; margin: 8px 0; }
  </style></head>
  <body>
    <div style="text-align:center;font-weight:bold;font-size:13px;">SHAUOOR WELFARE SOCIETY</div>
    <div style="text-align:center;font-size:10px;">${escapeHtml(title)}</div>
    <hr/>
    ${rowsHtml}
    <hr/>
    <div style="text-align:center;font-size:10px;">${escapeHtml(
      footer || "Thank you for supporting humanity."
    )}</div>
    <script>window.onload = () => { setTimeout(() => { window.print(); }, 200); };</script>
  </body></html>`);
  w.document.close();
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

export function printPersonForm(
  kind: "Donor" | "Donee",
  person: Record<string, unknown>,
  sections: Array<{ title: string; fields: Array<{ label: string; key: string }> }>
): void {
  const secHtml = sections
    .map((sec) => {
      const items = sec.fields
        .map(
          (field) =>
            `<div class="kv"><span class="k">${escapeHtml(field.label)}:</span><span>${escapeHtml(
              personFieldValue(person, field.key) || "-"
            )}</span></div>`
        )
        .join("");
      return `<div class="box"><div style="font-weight:700;color:#065f46;margin-bottom:6px;font-size:12px;">${escapeHtml(
        sec.title
      )}</div><div class="grid">${items}</div></div>`;
    })
    .join("");

  const picture = person.pictureUrl
    ? `<img src="${escapeHtml(String(person.pictureUrl))}" style="width:76px;height:86px;object-fit:cover;border:1px solid #cbd5e1;border-radius:4px;" />`
    : `<div style="width:76px;height:86px;border:1px dashed #94a3b8;display:flex;align-items:center;justify-content:center;font-size:10px;color:#64748b;">Photo</div>`;

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="sub">${escapeHtml(kind)} Registration Form — Reg No: ${escapeHtml(
          cellToText(person.membershipNo || person.registeredNo || person.id)
        )}</div>
      </div>
      ${picture}
    </div>
    ${secHtml}
    <div class="sigs">
      <div class="sig">Applicant / ${escapeHtml(kind)} Signature</div>
      <div class="sig">Field Coordinator</div>
      <div class="sig">Verification Officer</div>
      <div class="sig">Authorized Signatory</div>
    </div>
  `;
  openPrintWindow(html, "size: A4 portrait; margin: 12mm;");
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
        <div class="sub">Double-Entry Accounting Voucher (${escapeHtml(
          voucher.voucherType
        )})</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;font-size:14px;">${escapeHtml(voucher.voucherNo)}</div>
        <div class="sub">Date: ${escapeHtml(voucher.voucherDate)} · Status: ${escapeHtml(
          voucher.status.toUpperCase()
        )}</div>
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
        <tr style="font-weight:700;background:#f1f5f9;">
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
  }>;
}, options: { paper?: PrintPaper } = {}): void {
  const paper: PrintPaper = options.paper === "A5" ? "A5" : "A4";
  const lineRows = receipt.lines
    .map(
      (line, index) => `<tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(line.doneeName || "General Welfare")}</td>
      <td>${escapeHtml(line.category || "-")}</td>
      <td>${escapeHtml(line.fromDate)} → ${escapeHtml(line.toDate)}</td>
      <td class="num">${formatNum(line.amount)}</td>
    </tr>`
    )
    .join("");

  const distRows = receipt.distributions
    .map(
      (dist) => `<tr>
      <td>${escapeHtml(dist.monthLabel)}</td>
      <td>${escapeHtml(dist.doneeName || "General Welfare")}</td>
      <td class="num">${formatNum(dist.amount)}</td>
    </tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="sub">Official Donation Receipt</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;font-size:14px;">${escapeHtml(receipt.receiptNo)}</div>
        <div class="sub">Receipt Date: ${escapeHtml(receipt.receiptDate)} · Voucher: ${escapeHtml(
          receipt.voucherNo || "-"
        )}</div>
      </div>
    </div>
    <div class="box grid">
      <div class="kv"><span class="k">Donor:</span><span>${escapeHtml(receipt.donorName)}</span></div>
      <div class="kv"><span class="k">Donation Date:</span><span>${escapeHtml(
        receipt.donationDate
      )}</span></div>
      <div class="kv"><span class="k">Fund Restriction:</span><span>${
        receipt.restrictFund
          ? `Restricted (${escapeHtml(receipt.fundName || "Fund")})`
          : "Unrestricted"
      }</span></div>
      <div class="kv"><span class="k">Instrument Ref:</span><span>${escapeHtml(
        receipt.instrumentNo || "Cash"
      )}</span></div>
      <div class="kv" style="grid-column:span 2;"><span class="k">Amount in Words:</span><span><strong>${escapeHtml(
        amountInWords(receipt.totalAmount)
      )}</strong></span></div>
    </div>
    <table>
      <thead><tr><th>#</th><th>Donee / Beneficiary</th><th>Fund / Category</th><th>Period</th><th class="num">Amount (PKR)</th></tr></thead>
      <tbody>${lineRows}</tbody>
    </table>
    ${
      receipt.distributions.length > 0
        ? `<div style="margin-top:14px;font-weight:700;color:#065f46;">Month-wise Support Distribution</div>
           <table><thead><tr><th>Month</th><th>Beneficiary</th><th class="num">Allocated (PKR)</th></tr></thead><tbody>${distRows}</tbody></table>`
        : ""
    }
    <div class="sigs">
      <div class="sig">Donor Signature</div>
      <div class="sig">Cashier / Accounts</div>
      <div class="sig">Authorized Signatory</div>
    </div>
  `;
  openPrintWindow(
    html,
    pageCssFor(paper, "portrait"),
    paper === "A5" ? PAPER_A5_CSS : ""
  );
}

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
    paidAmount: number;
  }>;
}, options: { paper?: PrintPaper } = {}): void {
  const paper: PrintPaper = options.paper === "A5" ? "A5" : "A4";
  const rows = batch.lines
    .map(
      (line, index) => `<tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(line.receiptNo || "-")}</td>
      <td>${escapeHtml(line.donorName || "-")}</td>
      <td>${escapeHtml(line.doneeName || "-")} (${escapeHtml(line.doneeCategory || "-")})</td>
      <td>${escapeHtml(line.programName || "-")}</td>
      <td class="num">${formatNum(line.paidAmount)}</td>
    </tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="sub">Welfare Disbursement Batch — ${escapeHtml(batch.title)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;">${escapeHtml(batch.batchNo)}</div>
        <div class="sub">Date: ${escapeHtml(batch.batchDate)} · Status: ${escapeHtml(
          batch.status.toUpperCase()
        )} · Voucher: ${escapeHtml(batch.voucherNo || "-")}</div>
      </div>
    </div>
    <table>
      <thead><tr><th>#</th><th>Receipt Ref</th><th>Donor</th><th>Donee</th><th>Program</th><th class="num">Paid (PKR)</th></tr></thead>
      <tbody>
        ${rows}
        <tr style="font-weight:700;background:#f1f5f9;">
          <td colspan="5" style="text-align:right;">TOTAL DISBURSED (${escapeHtml(
            amountInWords(batch.totalAmount)
          )})</td>
          <td class="num">${formatNum(batch.totalAmount)}</td>
        </tr>
      </tbody>
    </table>
    <div class="sigs">
      <div class="sig">Generated By</div>
      <div class="sig">Approved By</div>
      <div class="sig">Proceeded / Paid By</div>
    </div>
  `;
  openPrintWindow(
    html,
    paper === "A5" ? "size: A5 landscape; margin: 6mm;" : "size: A4 landscape; margin: 12mm;",
    paper === "A5" ? PAPER_A5_CSS : ""
  );
}
