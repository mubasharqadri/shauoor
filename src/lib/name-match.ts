/**
 * Name matching used by the bulk importers.
 *
 * Spreadsheets are typed by people: extra spaces, punctuation, the odd swapped
 * letter or a slightly different transliteration (“Khyber Pakhtunkhawah” vs
 * “Khyber Pakhtunkhwa”). Instead of rejecting those rows, references are
 * matched exactly first and then against the closest existing name — while
 * refusing ambiguous matches so a row is never attached to the wrong parent.
 */

export interface NameLookupRow {
  id: number;
  name: string;
  code?: string;
}

/** Collapses whitespace and strips the usual spreadsheet noise from a cell. */
export function cleanName(value: unknown): string {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .replace(/,+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Aggressive comparison form: lowercase letters and digits only. */
export function normaliseName(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

/** Classic edit distance, with an early exit for obviously different names. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
}

/** Allowed typo distance for a name of this length (never more than 3). */
export function toleranceFor(length: number): number {
  if (length <= 3) return 0;
  if (length <= 5) return 1;
  return Math.min(3, Math.floor(length / 5));
}

export interface NameMatchResult {
  row: NameLookupRow | null;
  /** Closest existing names, used to build a helpful error message. */
  suggestions: string[];
  /**
   * Name that should be used when the row has to be created: either the
   * reference as typed, or the canonical form of a known abbreviation
   * (“KPK” → “Khyber Pakhtunkhwa”).
   */
  resolvedName: string;
}

/** `Province (name / id)` → `Province`, so bracketed notes never block a match. */
function stripNotes(value: string): string {
  return value.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Matches a reference against id, exact name/ISO code, then the closest
 * spelling. Fuzzy matches must be unique, otherwise `row` stays `null` and the
 * caller reports the ambiguity with suggestions.
 */
export function matchReference(
  reference: unknown,
  rows: NameLookupRow[],
  aliases: Record<string, string> = {}
): NameMatchResult {
  const typed = cleanName(reference);
  if (!typed) return { row: null, suggestions: [], resolvedName: "" };

  if (Number.isInteger(Number(typed)) && Number(typed) > 0) {
    const byId = rows.find((row) => row.id === Number(typed));
    if (byId) return { row: byId, suggestions: [], resolvedName: byId.name };
  }

  // “KPK”, “AJK”, “GB” … resolve to the canonical name before matching.
  const alias = aliases[normaliseName(typed)];
  const value = alias ?? typed;
  const resolvedName = alias ?? (stripNotes(typed) || typed);

  const findExact = (candidate: string) => {
    const wanted = normaliseName(candidate);
    if (!wanted) return null;
    return (
      rows.find((row) => normaliseName(row.name) === wanted) ??
      rows.find((row) => normaliseName(row.code ?? "") === wanted) ??
      null
    );
  };

  const exact =
    findExact(value) ??
    findExact(stripNotes(value)) ??
    findExact(stripNotes(typed)) ??
    findExact(typed);
  if (exact) return { row: exact, suggestions: [], resolvedName: exact.name };

  const wanted = normaliseName(stripNotes(value)) || normaliseName(value);
  if (!wanted) return { row: null, suggestions: [], resolvedName };

  let best: { row: NameLookupRow; distance: number } | null = null;
  let ambiguous = false;
  const scored: Array<{ name: string; distance: number }> = [];

  for (const row of rows) {
    const candidate = normaliseName(row.name);
    if (!candidate) continue;
    const distance = levenshtein(wanted, candidate);
    scored.push({ name: row.name, distance });
    if (distance > toleranceFor(Math.min(wanted.length, candidate.length))) continue;
    if (!best || distance < best.distance) {
      best = { row, distance };
      ambiguous = false;
    } else if (best && distance === best.distance && distance > 0) {
      ambiguous = true;
    }
  }

  if (best && !ambiguous) return { row: best.row, suggestions: [], resolvedName: best.row.name };

  const suggestions = scored
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3)
    .filter((entry) => entry.distance <= Math.max(3, toleranceFor(wanted.length) + 2))
    .map((entry) => entry.name);

  return { row: null, suggestions, resolvedName };
}
