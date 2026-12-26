/**
 * Dependency-free CSV utilities.
 *
 * The project no longer ships a spreadsheet parser with known security
 * advisories for CSV handling: `.csv` files are parsed here and only `.xlsx`
 * files go through the dedicated, maintained `read-excel-file` package.
 */

/** Serialises a 2D grid of cells as RFC 4180 CSV (with UTF-8 BOM). */
export function toCsv(rows: string[][]): string {
  const escape = (value: string): string =>
    /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  return (
    "\uFEFF" +
    rows.map((row) => row.map((cell) => escape(cell ?? "")).join(",")).join("\r\n")
  );
}

/**
 * Parses CSV text into a 2D grid. Supports quoted fields, escaped quotes,
 * CRLF/LF line endings and an optional byte-order mark.
 */
export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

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
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\r") {
      // handled by the following \n
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop trailing blank lines produced by the final newline.
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

/**
 * Converts a grid with a header row into objects.
 * Header cells are matched case-insensitively against the label→key map, so a
 * downloaded template can be edited and re-uploaded unchanged.
 */
export function gridToObjects(
  grid: string[][],
  labelToKey: Map<string, string>
): Record<string, unknown>[] {
  if (grid.length === 0) return [];
  const [header, ...dataRows] = grid;
  const keys = header.map((cell) => {
    const normalised = String(cell ?? "").trim().toLowerCase();
    return labelToKey.get(normalised) || String(cell ?? "").trim();
  });

  return dataRows
    .map((cells) => {
      const obj: Record<string, unknown> = {};
      keys.forEach((key, index) => {
        if (!key) return;
        const raw = cells[index];
        if (raw === undefined) return;
        const value = typeof raw === "string" ? raw.trim() : raw;
        if (value === "") return;
        obj[key] = value;
      });
      return obj;
    })
    .filter((obj) => Object.keys(obj).length > 0);
}

/** Normalises a value from a spreadsheet cell into a CSV-safe string. */
export function cellToText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}
