"use client";

import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export function formatPKR(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  return `PKR ${num.toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNum(value: number | string | null | undefined): string {
  const num = Number(value || 0);
  return num.toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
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

// Pakistani/South Asian numbering: Crore, Lakh, Thousand, Hundred
export function amountInWords(numInput: number | string): string {
  const num = Math.floor(Math.abs(Number(numInput || 0)));
  if (num === 0) return "Rupees Zero Only";

  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const rest = num % 1000;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest > 0) parts.push(threeDigits(rest));

  return `PKR ${parts.join(" ")} Only`;
}

export interface ExportColumn {
  key: string;
  label: string;
}

export function exportExcel(
  filename: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
) {
  const data = rows.map((r) => {
    const obj: Record<string, unknown> = {};
    for (const c of columns) {
      obj[c.label] = r[c.key] ?? "";
    }
    return obj;
  });

  const ws = XLSX.utils.json_to_sheet(data);
  ws["!cols"] = columns.map((c) => {
    const maxLen = Math.max(
      c.label.length,
      ...rows.map((r) => String(r[c.key] ?? "").length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 45) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Data");
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function downloadCSV(
  filename: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
) {
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = columns.map((c) => escapeCsv(c.label)).join(",");
  const lines = rows.map((r) =>
    columns.map((c) => escapeCsv(r[c.key])).join(",")
  );
  const csv = "\uFEFF" + [header, ...lines].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportPDF(
  title: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
  orientation: "portrait" | "landscape" = columns.length > 6
    ? "landscape"
    : "portrait"
) {
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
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
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => String(r[c.key] ?? ""))),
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

function openPrintWindow(html: string, pageCss: string) {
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
      </style>
    </head>
    <body>${html}</body>
    <script>window.onload = () => { setTimeout(() => { window.print(); }, 250); };</script>
  </html>`);
  w.document.close();
}

export function printA4(
  title: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[],
  orientation: "portrait" | "landscape" = columns.length > 6
    ? "landscape"
    : "portrait"
) {
  const th = columns.map((c) => `<th>${c.label}</th>`).join("");
  const trs = rows
    .map(
      (r) =>
        `<tr>${columns
          .map((c) => `<td>${String(r[c.key] ?? "")}</td>`)
          .join("")}</tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="sub">${title}</div>
      </div>
      <div class="sub">Printed: ${new Date().toLocaleString()}</div>
    </div>
    <table><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>
  `;
  openPrintWindow(html, `size: A4 ${orientation}; margin: 12mm;`);
}

export function printThermal(title: string, lines: Array<{ label: string; value: string }>, footer?: string) {
  const w = window.open("", "_blank", "width=360,height=640");
  if (!w) return;
  const rowsHtml = lines
    .map(
      (l) =>
        `<div style="display:flex;justify-content:space-between;margin:4px 0;"><span>${l.label}</span><span style="font-weight:bold;">${l.value}</span></div>`
    )
    .join("");
  w.document.write(`<!DOCTYPE html>
  <html><head><title>${title}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body { font-family: 'Courier New', monospace; width: 72mm; margin: 0 auto; font-size: 11px; color: #000; }
    hr { border: none; border-top: 1px dashed #000; margin: 8px 0; }
  </style></head>
  <body>
    <div style="text-align:center;font-weight:bold;font-size:13px;">SHAUOOR WELFARE SOCIETY</div>
    <div style="text-align:center;font-size:10px;">${title}</div>
    <hr/>
    ${rowsHtml}
    <hr/>
    <div style="text-align:center;font-size:10px;">${footer || "Thank you for supporting humanity."}</div>
    <script>window.onload = () => { setTimeout(() => { window.print(); }, 200); };</script>
  </body></html>`);
  w.document.close();
}

export function printPersonForm(
  kind: "Donor" | "Donee",
  person: Record<string, unknown>,
  sections: Array<{ title: string; fields: Array<{ label: string; key: string }> }>
) {
  const secHtml = sections
    .map((sec) => {
      const items = sec.fields
        .map(
          (f) =>
            `<div class="kv"><span class="k">${f.label}:</span><span>${String(
              person[f.key] ?? "-"
            )}</span></div>`
        )
        .join("");
      return `<div class="box"><div style="font-weight:700;color:#065f46;margin-bottom:6px;font-size:12px;">${sec.title}</div><div class="grid">${items}</div></div>`;
    })
    .join("");

  const pic = person.pictureUrl
    ? `<img src="${String(person.pictureUrl)}" style="width:76px;height:86px;object-fit:cover;border:1px solid #cbd5e1;border-radius:4px;" />`
    : `<div style="width:76px;height:86px;border:1px dashed #94a3b8;display:flex;align-items:center;justify-content:center;font-size:10px;color:#64748b;">Photo</div>`;

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="sub">${kind} Registration Form — Reg No: ${String(
    person.membershipNo || person.registeredNo || person.id || ""
  )}</div>
      </div>
      ${pic}
    </div>
    ${secHtml}
    <div class="sigs">
      <div class="sig">Applicant / ${kind} Signature</div>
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
}) {
  const rows = voucher.lines
    .map(
      (l, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${l.accountCode}</strong> — ${l.accountName}${
        l.partnerName ? `<br/><span class="sub">Partner: ${l.partnerName}</span>` : ""
      }</td>
        <td>${l.narration || ""}${
        l.analyticalText ? `<br/><span class="sub">${l.analyticalText}</span>` : ""
      }</td>
        <td class="num">${l.debit > 0 ? formatNum(l.debit) : "-"}</td>
        <td class="num">${l.credit > 0 ? formatNum(l.credit) : "-"}</td>
      </tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="sub">Double-Entry Accounting Voucher (${voucher.voucherType})</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;font-size:14px;">${voucher.voucherNo}</div>
        <div class="sub">Date: ${voucher.voucherDate} · Status: ${voucher.status.toUpperCase()}</div>
      </div>
    </div>
    <div class="box">
      <div class="kv"><span class="k">Narration:</span><span>${voucher.narration || "-"}</span></div>
      <div class="kv" style="margin-top:4px;"><span class="k">Amount in Words:</span><span><strong>${amountInWords(
        voucher.totalDebit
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
    <div style="margin-top:10px;font-size:10px;color:#64748b;text-align:right;">Page 1 of 1</div>
    <div class="sigs">
      <div class="sig">Prepared By</div>
      <div class="sig">Checked By (Accounts)</div>
      <div class="sig">Approved By (Director)</div>
    </div>
  `;
  openPrintWindow(html, "size: A4 portrait; margin: 12mm;");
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
}) {
  const lineRows = receipt.lines
    .map(
      (l, i) => `<tr>
      <td>${i + 1}</td>
      <td>${l.doneeName || "General Welfare"}</td>
      <td>${l.category || "-"}</td>
      <td>${l.fromDate} → ${l.toDate}</td>
      <td class="num">${formatNum(l.amount)}</td>
    </tr>`
    )
    .join("");

  const distRows = receipt.distributions
    .map(
      (d) => `<tr>
      <td>${d.monthLabel}</td>
      <td>${d.doneeName || "General Welfare"}</td>
      <td class="num">${formatNum(d.amount)}</td>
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
        <div style="font-weight:700;font-size:14px;">${receipt.receiptNo}</div>
        <div class="sub">Receipt Date: ${receipt.receiptDate} · Voucher: ${receipt.voucherNo || "-"}</div>
      </div>
    </div>
    <div class="box grid">
      <div class="kv"><span class="k">Donor:</span><span>${receipt.donorName}</span></div>
      <div class="kv"><span class="k">Donation Date:</span><span>${receipt.donationDate}</span></div>
      <div class="kv"><span class="k">Fund Restriction:</span><span>${
        receipt.restrictFund ? `Restricted (${receipt.fundName || "Fund"})` : "Unrestricted"
      }</span></div>
      <div class="kv"><span class="k">Instrument Ref:</span><span>${receipt.instrumentNo || "Cash"}</span></div>
      <div class="kv" style="grid-column:span 2;"><span class="k">Amount in Words:</span><span><strong>${amountInWords(
        receipt.totalAmount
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
  openPrintWindow(html, "size: A4 portrait; margin: 12mm;");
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
}) {
  const rows = batch.lines
    .map(
      (l, i) => `<tr>
      <td>${i + 1}</td>
      <td>${l.receiptNo || "-"}</td>
      <td>${l.donorName || "-"}</td>
      <td>${l.doneeName || "-"} (${l.doneeCategory || "-"})</td>
      <td>${l.programName || "-"}</td>
      <td class="num">${formatNum(l.paidAmount)}</td>
    </tr>`
    )
    .join("");

  const html = `
    <div class="header">
      <div>
        <div class="brand">Shauoor Welfare Society</div>
        <div class="sub">Welfare Disbursement Batch — ${batch.title}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;">${batch.batchNo}</div>
        <div class="sub">Date: ${batch.batchDate} · Status: ${batch.status.toUpperCase()} · Voucher: ${
    batch.voucherNo || "-"
  }</div>
      </div>
    </div>
    <table>
      <thead><tr><th>#</th><th>Receipt Ref</th><th>Donor</th><th>Donee</th><th>Program</th><th class="num">Paid (PKR)</th></tr></thead>
      <tbody>
        ${rows}
        <tr style="font-weight:700;background:#f1f5f9;">
          <td colspan="5" style="text-align:right;">TOTAL DISBURSED (${amountInWords(
            batch.totalAmount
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
  openPrintWindow(html, "size: A4 landscape; margin: 12mm;");
}
