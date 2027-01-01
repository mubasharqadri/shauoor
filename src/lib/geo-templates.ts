import type { ExportColumn } from "@/lib/exports";

/**
 * One template definition per geography table.
 *
 * These are the columns the CSV uploaders accept. The parent column carries a
 * **name** (not a numeric id), because that is what a real spreadsheet holds —
 * `Lahore, Punjab` is enough; the server resolves the name, ISO code or id to
 * the right parent row.
 *
 * Client-safe: no database import, so both the Setup → Locations page and the
 * Bulk Database Upload page render the exact same template.
 */

export type GeoTarget = "countries" | "provinces" | "districts" | "cities" | "areas";

export interface GeoTemplate {
  key: GeoTarget;
  label: string;
  /** Parent column key used inside the CSV (name, ISO code or id). */
  parentKey?: string;
  columns: ExportColumn[];
  sampleRow: Record<string, unknown>;
  hint: string;
}

export const GEO_TEMPLATES: Record<GeoTarget, GeoTemplate> = {
  countries: {
    key: "countries",
    label: "Countries",
    columns: [
      { key: "name", label: "Country Name" },
      { key: "isoCode", label: "ISO Code (e.g. PK)" },
      { key: "phoneCode", label: "Phone Code (e.g. +92)" },
    ],
    sampleRow: { name: "Pakistan", isoCode: "PK", phoneCode: "+92" },
    hint: "Country names must be unique; existing ones are skipped.",
  },
  provinces: {
    key: "provinces",
    label: "Provinces",
    parentKey: "country",
    columns: [
      { key: "name", label: "Province Name" },
      { key: "country", label: "Country (name / ISO code / id)" },
    ],
    sampleRow: { name: "Balochistan", country: "Pakistan" },
    hint: "The country may be given by name, ISO code or id. When only one country exists it is used automatically.",
  },
  districts: {
    key: "districts",
    label: "Districts",
    parentKey: "province",
    columns: [
      { key: "name", label: "District Name" },
      { key: "province", label: "Province (name / id)" },
    ],
    sampleRow: { name: "Pakpattan", province: "Punjab" },
    hint: "The province may be given by name or id (small typos are tolerated). A province that does not exist yet is created automatically — switch that off in the upload dialog if you prefer.",
  },
  cities: {
    key: "cities",
    label: "Cities",
    parentKey: "district",
    columns: [
      { key: "name", label: "City Name" },
      { key: "district", label: "District (name / id)" },
    ],
    sampleRow: { name: "Murree", district: "Rawalpindi" },
    hint: "The district may be given by name or id. You may add “Province” and “Country” columns as well, so missing parents can be created in one go.",
  },
  areas: {
    key: "areas",
    label: "Areas",
    parentKey: "city",
    columns: [
      { key: "name", label: "Area Name" },
      { key: "city", label: "City (name / id)" },
    ],
    sampleRow: { name: "Satellite Town", city: "Rawalpindi" },
    hint: "The city may be given by name or id.",
  },
};

export const GEO_TARGETS: GeoTarget[] = [
  "countries",
  "provinces",
  "districts",
  "cities",
  "areas",
];

export function isGeoTarget(value: string): value is GeoTarget {
  return (GEO_TARGETS as string[]).includes(value);
}

/* ------------------------------- vouchers -------------------------------- */

/**
 * Line-based voucher template: one row per voucher **line**, rows sharing a
 * `voucherNo` become one voucher. Leave `voucherNo` empty to let the system
 * allocate the next number for that voucher type.
 */
export const VOUCHER_IMPORT_COLUMNS: ExportColumn[] = [
  { key: "externalRef", label: "Stable source reference (required if Voucher No blank)" },
  { key: "voucherNo", label: "Voucher No (blank = auto number)" },
  { key: "voucherType", label: "Type (JV / CRV / BRV / CPV / BPV / CV)" },
  { key: "voucherDate", label: "Voucher Date (YYYY-MM-DD)" },
  { key: "narration", label: "Voucher Narration" },
  { key: "accountCode", label: "Account Code" },
  { key: "accountId", label: "Account ID (alternative to code)" },
  { key: "debit", label: "Debit" },
  { key: "credit", label: "Credit" },
  { key: "lineNarration", label: "Line Narration" },
  { key: "costCenter", label: "Cost Center (name or id)" },
  { key: "partnerType", label: "Partner Type (donor / donee / vendor / employee)" },
  { key: "partnerName", label: "Partner Name" },
];

export const VOUCHER_IMPORT_SAMPLE: Record<string, unknown> = {
  externalRef: "EXAMPLE-JV-01",
  voucherNo: "",
  voucherType: "JV",
  voucherDate: "2026-04-01",
  narration: "Office stationery",
  accountCode: "5200",
  debit: 5000,
  credit: 0,
  lineNarration: "Stationery purchased",
  costCenter: "General Welfare",
};

/** Second sample row so the downloaded template shows a balanced pair. */
export const VOUCHER_IMPORT_SAMPLE_CREDIT: Record<string, unknown> = {
  externalRef: "EXAMPLE-JV-01",
  voucherNo: "",
  voucherType: "JV",
  voucherDate: "2026-04-01",
  narration: "Office stationery",
  accountCode: "1000",
  debit: 0,
  credit: 5000,
  lineNarration: "Paid from cash",
  costCenter: "General Welfare",
};
