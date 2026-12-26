"use client";

import { readSheet } from "read-excel-file/universal-single-thread";
import { cellToText, gridToObjects, parseCsv } from "./csv";

/**
 * Reads a user-selected `.csv` or `.xlsx` file into a header + rows grid.
 * Shared by every import dialog so the upload rules stay identical.
 */
export async function readSpreadsheetFile(file: File): Promise<string[][]> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".xls")) {
    throw new Error(
      "Legacy .xls files are not supported. Please save the file as .xlsx or .csv and try again."
    );
  }

  if (name.endsWith(".csv") || file.type === "text/csv") {
    return parseCsv(await file.text());
  }

  if (name.endsWith(".xlsx")) {
    const sheet = await readSheet(file);
    return (sheet as unknown[][]).map((row) => row.map((cell) => cellToText(cell)));
  }

  throw new Error("Unsupported file type. Please upload a .csv or .xlsx file.");
}

/**
 * Reads a file and converts it into API-ready objects, matching spreadsheet
 * headers against the human labels and machine keys of the target columns.
 */
export async function readSpreadsheetObjects(
  file: File,
  columns: Array<{ key: string; label: string }>
): Promise<Record<string, unknown>[]> {
  const grid = await readSpreadsheetFile(file);
  const labelToKey = new Map<string, string>();
  for (const column of columns) {
    labelToKey.set(column.label.trim().toLowerCase(), column.key);
    labelToKey.set(column.key.trim().toLowerCase(), column.key);
  }
  return gridToObjects(grid, labelToKey);
}
