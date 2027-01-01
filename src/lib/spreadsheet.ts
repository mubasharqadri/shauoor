"use client";

import { readSheet } from "read-excel-file/universal-single-thread";
import {
  cellToText,
  compactHeader,
  detectDelimiter,
  gridToObjectsDetailed,
  parseCsv,
  type CsvDelimiter,
  type GridMapping,
} from "./csv";

/**
 * Reads a user-selected spreadsheet (`.csv`, `.tsv`, `.txt`, `.xlsx`) into a
 * header + rows grid, and maps the header row onto the expected column keys.
 *
 * Header matching is deliberately forgiving, because people retype or reorder
 * template columns: “District Name”, “district”, “District (name / id)” and the
 * machine key `districtName` all resolve to the same field. Anything that
 * cannot be matched is reported back to the UI instead of silently uploading
 * rows the API cannot read.
 */

export interface SpreadsheetColumn {
  key: string;
  label: string;
}

export interface SpreadsheetRead {
  rows: Record<string, unknown>[];
  headers: string[];
  mapping: GridMapping[];
  /** Headers present in the file that matched no expected column. */
  unmatched: string[];
  /** Expected columns missing from the file. */
  missing: string[];
  /** Delimiter used for text files (`null` for `.xlsx`). */
  delimiter: CsvDelimiter | null;
  /** 1-based row number of the header row inside the file. */
  headerRow: number;
  /** 1-based row number of the first data row (used for error messages). */
  firstDataRow: number;
}

const DELIMITER_LABEL: Record<CsvDelimiter, string> = {
  ",": "comma",
  ";": "semicolon",
  "\t": "tab",
  "|": "pipe",
};

export function describeDelimiter(delimiter: CsvDelimiter | null): string {
  return delimiter ? DELIMITER_LABEL[delimiter] : "Excel sheet";
}

/** `districtName` → `district name`, so camelCase keys match typed headers. */
function words(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Adds singular/plural forms of the last word (`Districts` ↔ `District`). */
function numberVariants(value: string): string[] {
  const parts = value.split(" ");
  const last = parts.pop() ?? "";
  const forms = new Set<string>([value]);
  const rebuild = (word: string) => [...parts, word].join(" ").trim();
  if (/ies$/i.test(last)) forms.add(rebuild(last.replace(/ies$/i, "y")));
  else if (/(ses|xes|zes|ches|shes)$/i.test(last)) forms.add(rebuild(last.replace(/es$/i, "")));
  else if (/s$/i.test(last) && !/ss$/i.test(last)) forms.add(rebuild(last.replace(/s$/i, "")));
  else if (last) forms.add(rebuild(`${last}s`));
  return [...forms];
}

/** Every spelling of a column we are willing to accept. */
function columnVariants(column: SpreadsheetColumn): string[] {
  const collected = new Set<string>();
  const addRaw = (value: string) => {
    const trimmed = value.replace(/\s+/g, " ").trim();
    if (trimmed) collected.add(trimmed);
  };
  const add = (value: string) => {
    const trimmed = value.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
    if (trimmed) collected.add(trimmed);
  };

  for (const source of [column.label, column.key]) {
    // The untouched label (e.g. “Province (name / id)”) must match as written.
    addRaw(source);
    add(source);
    const spelled = words(source);
    add(spelled);
    // “District Name” → “District” (and vice-versa “District” → “District Name”)
    add(spelled.replace(/\bname\b/gi, " "));
    if (!/\bname\b/i.test(spelled)) add(`${spelled} name`);
    for (const variant of numberVariants(spelled)) {
      add(variant);
      add(variant.replace(/\bname\b/gi, " "));
      if (!/\bname\b/i.test(variant)) add(`${variant} name`);
    }
  }

  // “… (name / id)” columns also accept the bare id spelling (`provinceId`).
  if (column.key !== "name") {
    for (const variant of [...collected]) {
      const stripped = variant.replace(/\bname\b/gi, " ").replace(/\bid\b/gi, " ").replace(/\s+/g, " ").trim();
      if (!stripped) continue;
      collected.add(`${stripped} id`);
    }
  }

  return [...collected];
}

/** Builds the compact-header → column-key lookup used to map a file's header row. */
export function buildHeaderMap(columns: SpreadsheetColumn[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const column of columns) {
    for (const variant of columnVariants(column)) {
      const compact = compactHeader(variant);
      if (compact && !map.has(compact)) map.set(compact, column.key);
    }
  }
  return map;
}

async function readGrid(
  file: File
): Promise<{ grid: string[][]; delimiter: CsvDelimiter | null }> {
  if(file.size>10*1024*1024)throw new Error("Maximum import file size is 10 MB. Split large files before uploading.");
  const name = file.name.toLowerCase();

  if (name.endsWith(".xls")) {
    throw new Error(
      "Legacy .xls files are not supported. Please save the file as .xlsx or .csv and try again."
    );
  }

  const isText =
    name.endsWith(".csv") ||
    name.endsWith(".tsv") ||
    name.endsWith(".txt") ||
    ["text/csv", "text/tab-separated-values", "text/plain", "application/csv"].includes(file.type);

  if (isText) {
    const text = await file.text();
    if (!text.replace(/^\uFEFF/, "").trim()) {
      throw new Error("The selected file is empty.");
    }
    const delimiter = detectDelimiter(text);
    return { grid: parseCsv(text, delimiter), delimiter };
  }

  if (name.endsWith(".xlsx")) {
    const sheet = await readSheet(file);
    const grid = (sheet as unknown[][]).map((row) => row.map((cell) => cellToText(cell)));
    return { grid, delimiter: null };
  }

  throw new Error(
    "Unsupported file type. Please upload a .csv, .tsv or .xlsx file (or save your sheet as CSV)."
  );
}

/** Reads a spreadsheet and reports exactly how each header was mapped. */
export async function readSpreadsheetPreview(
  file: File,
  columns: SpreadsheetColumn[]
): Promise<SpreadsheetRead> {
  const { grid, delimiter } = await readGrid(file);
  const headerMap = buildHeaderMap([...columns,{key:"exampleRow",label:"Example Row (leave blank for real data)"}]);

  // Reports are often exported with a title above the header row; pick the row
  // that matches the expected columns best instead of blindly using row 1.
  let headerIndex = 0;
  let bestScore = -1;
  const inspected = Math.min(grid.length, 10);
  for (let index = 0; index < inspected; index++) {
    const cells = grid[index] ?? [];
    const score = cells.filter((cell) => headerMap.has(compactHeader(cell))).length;
    if (score > bestScore) {
      bestScore = score;
      headerIndex = index;
    }
  }
  if (bestScore <= 0) headerIndex = 0;

  const { rows, headers, mapping, unmatched } = gridToObjectsDetailed(
    grid.slice(headerIndex),
    headerMap
  );

  const dataRows=rows.filter(row=>String(row.exampleRow??"").trim().toUpperCase()!=="EXAMPLE").map(row=>{const copy={...row};delete copy.exampleRow;return copy;});
  if(dataRows.length>5000)throw new Error("Maximum 5,000 rows per upload. Split your file into chunks.");
  const matchedKeys = new Set(mapping.map((entry) => entry.key).filter(Boolean) as string[]);
  const missing = columns
    .filter((column) => !matchedKeys.has(column.key))
    .map((column) => column.label);

  return {
    rows:dataRows,
    headers,
    mapping,
    unmatched,
    missing,
    delimiter,
    headerRow: headerIndex + 1,
    firstDataRow: headerIndex + 2,
  };
}

/** Throws an actionable error when a parsed file cannot be imported. */
export function validateSpreadsheetRead(
  read: SpreadsheetRead,
  columns: SpreadsheetColumn[]
): void {
  if (read.headers.length === 0) {
    throw new Error("The file has no header row. The first row must contain column headers.");
  }

  if (read.mapping.every((entry) => !entry.key)) {
    const expected = columns
      .slice(0, 4)
      .map((column) => `“${column.label}”`)
      .join(", ");
    const found = read.headers.filter(Boolean).join(", ");
    throw new Error(
      `The header row was not recognised. Expected ${expected}. The file contains: ${found || "nothing"}. ` +
        "Download the CSV template and keep its first row unchanged."
    );
  }

  if (read.rows.length === 0) {
    throw new Error("No data rows found below the header row.");
  }

  const needsName = columns.some((column) => column.key === "name");
  if (needsName && !read.mapping.some((entry) => entry.key === "name")) {
    const nameColumn = columns.find((column) => column.key === "name");
    throw new Error(
      `The “${nameColumn?.label ?? "Name"}” column was not found in the file. ` +
        `Found columns: ${read.headers.filter(Boolean).join(", ") || "none"}.`
    );
  }
}

/**
 * Reads a file and converts it into API-ready objects, matching spreadsheet
 * headers against the human labels and machine keys of the target columns.
 * Throws a specific, actionable message when the file cannot be understood.
 */
export async function readSpreadsheetObjects(
  file: File,
  columns: SpreadsheetColumn[]
): Promise<Record<string, unknown>[]> {
  const preview = await readSpreadsheetPreview(file, columns);
  validateSpreadsheetRead(preview, columns);
  return preview.rows;
}

/** Backwards-compatible grid reader used by previews. */
export async function readSpreadsheetFile(file: File): Promise<string[][]> {
  const { grid } = await readGrid(file);
  return grid;
}
