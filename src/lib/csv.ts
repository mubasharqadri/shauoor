/**
 * Dependency-free CSV / TSV utilities.
 *
 * The project no longer ships a spreadsheet parser with known security
 * advisories for CSV handling: `.csv`/`.tsv` files are parsed here and only
 * `.xlsx` files go through the dedicated, maintained `read-excel-file` package.
 *
 * Real-world spreadsheets are **not** always comma-separated: Excel on many
 * locales saves semicolons, “Text (Tab delimited)” saves tabs, and some exports
 * use pipes. The parser therefore detects the delimiter from the file itself,
 * so a tab-separated file renamed `.csv` still imports correctly.
 */

export type CsvDelimiter = "," | ";" | "\t" | "|";

const DELIMITERS: CsvDelimiter[] = [",", ";", "\t", "|"];

/** Splits a single line into the delimiter positions that are outside quotes. */
function countOutsideQuotes(line: string, delimiter: CsvDelimiter): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i++;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && char === delimiter) count++;
  }
  return count;
}

/** Most frequent value of a small numeric list. */
function mostCommon(values: number[]): number {
  const tally = new Map<number, number>();
  for (const value of values) tally.set(value, (tally.get(value) ?? 0) + 1);
  let best = values[0] ?? 0;
  let bestCount = 0;
  for (const [value, count] of tally) {
    if (count > bestCount || (count === bestCount && value > best)) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Guesses the delimiter of a delimited text file (`,` `;` tab `|`).
 *
 * The first few non-empty lines are inspected: the delimiter that appears the
 * most often *and* most consistently wins, so quoted commas inside a
 * tab-separated file never fool the detector.
 */
export function detectDelimiter(text: string): CsvDelimiter {
  const withoutBom = text.replace(/^\uFEFF/, "");
  const sample = withoutBom
    .split(/\r\n|\r|\n/)
    .filter((line) => line.trim() !== "")
    .slice(0, 10);
  if (sample.length === 0) return ",";

  let best: CsvDelimiter = ",";
  let bestScore = -1;

  for (const delimiter of DELIMITERS) {
    const counts = sample
      .map((line) => countOutsideQuotes(line, delimiter))
      .filter((count) => count > 0);
    if (counts.length === 0) continue;

    const mode = mostCommon(counts);
    const consistency = counts.filter((count) => count === mode).length / counts.length;
    const coverage = counts.length / sample.length;
    // Prefer many, consistent columns covering every sampled line.
    const score = mode * 10 * consistency + coverage;
    if (score > bestScore) {
      bestScore = score;
      best = delimiter;
    }
  }

  return best;
}

/** Serialises a 2D grid of cells as RFC 4180 CSV (with UTF-8 BOM). */
export function toCsv(rows: string[][]): string {
  const escape = (value: string): string =>
    /[",;\t\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  return (
    "\uFEFF" +
    rows.map((row) => row.map((cell) => escape(cell ?? "")).join(",")).join("\r\n")
  );
}

/**
 * Parses delimited text into a 2D grid.
 *
 * Supports quoted fields, escaped quotes, CRLF / LF / lone-CR line endings, an
 * optional byte-order mark and an explicit or auto-detected delimiter.
 */
export function parseCsv(text: string, delimiter?: CsvDelimiter): string[][] {
  const input = text.replace(/^\uFEFF/, "");
  const sep = delimiter ?? detectDelimiter(input);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    // Drop cells that are empty only because of a trailing delimiter.
    while (row.length > 1 && row[row.length - 1].trim() === "") row.pop();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < input.length; i++) {
    const char = input[i];

    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === sep) {
      endField();
    } else if (char === "\r") {
      // A lone CR is an old-Mac line break; CRLF is handled by the \n below.
      if (input[i + 1] !== "\n") endRow();
    } else if (char === "\n") {
      endRow();
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) endRow();

  // Blank lines are kept so spreadsheet row numbers stay accurate for error
  // messages; they are dropped later because they contain no cell values.
  return rows;
}

/** Lower-cases a header and strips punctuation/accents so labels compare equal. */
export function normaliseHeader(value: unknown): string {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Header form without spaces, used as a forgiving lookup key. */
export function compactHeader(value: unknown): string {
  return normaliseHeader(value).replace(/\s+/g, "");
}

export interface GridMapping {
  /** Raw header cell as it appeared in the file. */
  header: string;
  /** Column key it resolved to, or `null` when it was not recognised. */
  key: string | null;
}

export interface GridParseResult {
  rows: Record<string, unknown>[];
  headers: string[];
  mapping: GridMapping[];
  /** Header cells that could not be matched to a column. */
  unmatched: string[];
}

/**
 * Converts a header + data grid into objects using a normalised header map.
 *
 * Recognised headers keep their mapped key; unrecognised ones are reported back
 * (instead of silently producing objects the API cannot read).
 */
export function gridToObjectsDetailed(
  grid: string[][],
  labelToKey: Map<string, string>
): GridParseResult {
  if (grid.length === 0) {
    return { rows: [], headers: [], mapping: [], unmatched: [] };
  }

  const [headerRow, ...dataRows] = grid;
  const map = new Map<string, string>();
  for (const [label, key] of labelToKey) {
    const compact = compactHeader(label);
    if (compact) map.set(compact, key);
    const loose = normaliseHeader(label);
    if (loose && !map.has(loose)) map.set(loose, key);
  }

  const headers = headerRow.map((cell) => String(cell ?? "").trim());
  const mapping: GridMapping[] = headers.map((header) => ({
    header,
    key: header ? (map.get(compactHeader(header)) ?? map.get(normaliseHeader(header)) ?? null) : null,
  }));
  const unmatched = mapping
    .filter((entry) => entry.header && !entry.key)
    .map((entry) => entry.header);

  const rows = dataRows
    .map((cells) => {
      const obj: Record<string, unknown> = {};
      mapping.forEach((entry, index) => {
        if (!entry.key) return;
        const raw = cells[index];
        if (raw === undefined) return;
        const value = typeof raw === "string" ? raw.trim() : raw;
        if (value === "") return;
        obj[entry.key] = value;
      });
      return obj;
    })
    .filter((obj) => Object.keys(obj).length > 0);

  return { rows, headers, mapping, unmatched };
}

/**
 * Converts a grid with a header row into objects.
 * Header cells are matched forgivingly against the label→key map, so a
 * downloaded template can be edited and re-uploaded unchanged.
 */
export function gridToObjects(
  grid: string[][],
  labelToKey: Map<string, string>
): Record<string, unknown>[] {
  return gridToObjectsDetailed(grid, labelToKey).rows;
}

/** Normalises a value from a spreadsheet cell into a CSV-safe string. */
export function cellToText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}
