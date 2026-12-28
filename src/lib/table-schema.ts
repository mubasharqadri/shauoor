import { getTableColumns } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";

/**
 * Single source of truth for "which database columns does this record have".
 *
 * Import templates and CSV/Excel/PDF exports are generated from this registry so
 * they always contain **every** column of the underlying table — including the
 * ones the UI never shows in its table view — and never drift when the schema
 * changes.
 *
 * The registry is server-only because it imports the Drizzle schema.
 */

export interface TableColumnMeta {
  /** Property/API key (camelCase) used in JSON, CSV headers and import files. */
  key: string;
  /** Human label derived from the database column name. */
  label: string;
  /** Physical snake_case column name. */
  dbName: string;
  /** Drizzle data type: string | number | boolean | date | json | … */
  dataType: string;
  /** The column must be supplied by the client (NOT NULL, no default). */
  required: boolean;
  /** Primary keys, timestamps and other server-managed columns. */
  readOnly: boolean;
  hasDefault: boolean;
  /** Credentials and other values that must never appear in a CSV/template. */
  sensitive: boolean;
}

export interface TableDefinition {
  table: PgTable;
  /** Permission module used to guard access to the column metadata. */
  module: string;
  label: string;
}

/** Explicit labels for keys where automatic humanisation would read badly. */
const LABEL_OVERRIDES: Record<string, string> = {
  id: "ID",
  cnic: "CNIC",
  ntn: "NTN",
  strn: "STRN",
  regNo: "Registration No",
  poBox: "PO Box",
  isoCode: "ISO Code",
  phoneCode: "Phone Code",
  membershipNo: "Membership No",
  membershipDate: "Membership Date",
  designation: "Designation",
  donorId: "Donor ID",
  doneeId: "Donee ID",
  costCenterId: "Cost Center ID",
  accountId: "Account ID",
  voucherId: "Voucher ID",
  voucherNo: "Voucher No",
  receiptId: "Receipt ID",
  receiptNo: "Receipt No",
  receiptLineId: "Receipt Line ID",
  batchId: "Batch ID",
  batchNo: "Batch No",
  lineNo: "Line No",
  lineId: "Line ID",
  voucherLineId: "Voucher Line ID",
  employeeId: "Employee ID",
  roleId: "Role ID",
  userId: "User ID",
  countryId: "Country ID",
  provinceId: "Province ID",
  districtId: "District ID",
  cityId: "City ID",
  areaId: "Area ID",
  campaignId: "Campaign ID",
  missionId: "Mission ID",
  volunteerId: "Volunteer ID",
  donorImpactLinkId: "Donor Impact Link ID",
  passwordHash: "Password Hash",
  portalPassword: "Portal Password",
  portalActive: "Portal Active",
  portalEmail: "Portal Email",
  isFeatured: "Featured",
  createdAt: "Created At",
  updatedAt: "Updated At",
  voucherType: "Voucher Type",
  voucherDate: "Voucher Date",
  receiptDate: "Receipt Date",
  donationDate: "Donation Date",
  batchDate: "Batch Date",
  monthKey: "Month",
  monthLabel: "Month Label",
  checkIn: "Check In",
  checkOut: "Check Out",
  lateMinutes: "Late (Minutes)",
  netSalary: "Net Salary",
  basicSalary: "Basic Salary",
  grossSalary: "Gross Salary",
  taxAmount: "Tax Amount",
  donorType: "Donor Type",
  doneeType: "Donee Type",
  fullName: "Full Name",
  guardianName: "Guardian Name",
  targetAmount: "Target Amount",
  raisedAmount: "Raised Amount",
  openingBalance: "Opening Balance",
  missionType: "Mission Type",
  customType: "Custom Type",
  mediaUrls: "Media URLs",
  shareOnWebsite: "Share On Website",
  nadraVerified: "NADRA Verified",
  donorImpactLinks: "Donor Impact Links",
};

/** Turns `date_of_birth` / `dateOfBirth` into `Date Of Birth`. */
function humanise(name: string): string {
  const spaced = name
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  return spaced
    .split(" ")
    .map((word) =>
      word.length <= 3 && word === word.toUpperCase() ? word : word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(" ");
}

/** Never exported or asked for in a template, even though the column exists. */
const SENSITIVE_KEYS = new Set(["passwordHash"]);

/** Columns the server always owns; never asked for in import templates. */
function isServerManaged(key: string, column: PgColumn): boolean {
  if (column.primary) return true;
  if (key === "createdAt" || key === "updatedAt") return true;
  return false;
}

export function describeTable(table: PgTable): TableColumnMeta[] {
  const columns = getTableColumns(table as never) as Record<string, PgColumn>;

  return Object.entries(columns).map(([key, column]) => {
    const dbName = column.name;
    const hasDefault = Boolean(column.hasDefault);
    const readOnly = isServerManaged(key, column);

    return {
      key,
      label: LABEL_OVERRIDES[key] ?? humanise(key),
      dbName,
      dataType: String(column.dataType ?? column.columnType ?? "string"),
      required: Boolean(column.notNull) && !hasDefault && !readOnly,
      readOnly,
      hasDefault,
      sensitive: SENSITIVE_KEYS.has(key),
    } satisfies TableColumnMeta;
  });
}

/**
 * Tables exposed to the client for template/export generation.
 *
 * Keep the keys stable: pages reference them (`table="donors"`), and the
 * `/api/schema/columns` endpoint resolves them.
 */
export const TABLE_REGISTRY: Record<string, TableDefinition> = {
  companies: { table: schema.companies, module: "setup", label: "Companies" },
  countries: { table: schema.countries, module: "setup", label: "Countries" },
  provinces: { table: schema.provinces, module: "setup", label: "Provinces" },
  districts: { table: schema.districts, module: "setup", label: "Districts" },
  cities: { table: schema.cities, module: "setup", label: "Cities" },
  areas: { table: schema.areas, module: "setup", label: "Areas" },
  costCenters: { table: schema.costCenters, module: "setup", label: "Cost Centers" },
  roles: { table: schema.roles, module: "roles", label: "Roles" },
  users: { table: schema.users, module: "users", label: "Users" },
  auditLogs: { table: schema.auditLogs, module: "audit", label: "Audit Log" },
  donors: { table: schema.donors, module: "donors", label: "Donors" },
  donees: { table: schema.donees, module: "donees", label: "Donees" },
  caseCoordinators: {
    table: schema.caseCoordinators,
    module: "case_coordinators",
    label: "Case Coordinators",
  },
  accounts: { table: schema.accounts, module: "accounts", label: "Chart of Accounts" },
  vouchers: { table: schema.vouchers, module: "vouchers", label: "Vouchers" },
  voucherLines: { table: schema.voucherLines, module: "vouchers", label: "Voucher Lines" },
  voucherAnalyticalLines: {
    table: schema.voucherAnalyticalLines,
    module: "vouchers",
    label: "Voucher Analytical Lines",
  },
  donationReceipts: {
    table: schema.donationReceipts,
    module: "receipts",
    label: "Donation Receipts",
  },
  donationReceiptLines: {
    table: schema.donationReceiptLines,
    module: "receipts",
    label: "Donation Receipt Lines",
  },
  donationDistributions: {
    table: schema.donationDistributions,
    module: "receipts",
    label: "Donation Distributions",
  },
  disbursementBatches: {
    table: schema.disbursementBatches,
    module: "disbursements",
    label: "Disbursement Batches",
  },
  disbursementLines: {
    table: schema.disbursementLines,
    module: "disbursements",
    label: "Disbursement Lines",
  },
  campaigns: { table: schema.campaigns, module: "campaigns", label: "Campaigns" },
  leads: { table: schema.leads, module: "leads", label: "CRM Leads" },
  employees: { table: schema.employees, module: "employees", label: "Employees" },
  attendanceLogs: { table: schema.attendanceLogs, module: "attendance", label: "Attendance" },
  remoteWorkRequests: {
    table: schema.remoteWorkRequests,
    module: "attendance",
    label: "Remote Work Requests",
  },
  leaveRequests: { table: schema.leaveRequests, module: "leaves", label: "Leave Requests" },
  taxSlabs: { table: schema.taxSlabs, module: "salaries", label: "Tax Slabs" },
  salaryRuns: { table: schema.salaryRuns, module: "salaries", label: "Salary Runs" },
  salarySlips: { table: schema.salarySlips, module: "salaries", label: "Salary Slips" },
  employeeAdvances: { table: schema.employeeAdvances, module: "advances", label: "Employee Advances" },
  employeeLoans: { table: schema.employeeLoans, module: "loans", label: "Employee Loans" },
  vendors: { table: schema.vendors, module: "vendors", label: "Vendors" },
  volunteers: { table: schema.volunteers, module: "missions", label: "Volunteers" },
  missions: { table: schema.missions, module: "missions", label: "Missions" },
  missionAssignments: {
    table: schema.missionAssignments,
    module: "missions",
    label: "Mission Assignments",
  },
  missionResults: { table: schema.missionResults, module: "missions", label: "Mission Results" },
  posts: { table: schema.posts, module: "posts", label: "Posts" },
  mediaAssets: { table: schema.mediaAssets, module: "media", label: "Media Library" },
  contactMessages: { table: schema.contactMessages, module: "setup", label: "Contact Messages" },
  sitePages: { table: schema.sitePages, module: "setup", label: "Site Pages" },
  emailOutbox: { table: schema.emailOutbox, module: "setup", label: "Email Outbox" },
  missionTypesCustom: {
    table: schema.missionTypesCustom,
    module: "missions",
    label: "Custom Mission Types",
  },
  nadraRecords: { table: schema.nadraRecords, module: "donors", label: "NADRA Records" },
  donorImpactLinks: {
    table: schema.donorImpactLinks,
    module: "donors",
    label: "Donor Impact Links",
  },
};

/** Column metadata for one registry key, or `null` when the key is unknown. */
export function tableColumns(key: string): TableColumnMeta[] | null {
  const definition = TABLE_REGISTRY[key];
  if (!definition) return null;
  return describeTable(definition.table);
}

/** Columns safe to show in a template or an export file. */
export function publicTableColumns(key: string): TableColumnMeta[] {
  return (tableColumns(key) ?? []).filter((column) => !column.sensitive);
}

const DATE_KEY = /(date|dob|joining|month|day)$/i;
const TIME_KEY = /(time|checkin|checkout|inTime|outTime)$/i;

/**
 * Builds the placeholder row shown as the first data line of a CSV template.
 *
 * Required values get a realistic example (a date, a time, `0`, `false` or a
 * name); optional ones stay blank so nothing is imported by accident.
 */
export function buildSampleRow(columns: TableColumnMeta[]): Record<string, string> {
  const row: Record<string, string> = {};
  const today = new Date().toISOString().slice(0, 10);

  for (const column of columns) {
    if (column.readOnly || column.sensitive) {
      row[column.key] = "";
      continue;
    }
    if (column.dataType === "number") row[column.key] = column.required ? "1" : "";
    else if (column.dataType === "boolean") row[column.key] = "false";
    else if (column.dataType === "date") row[column.key] = column.required ? today : "";
    else if (!column.required) row[column.key] = "";
    else if (DATE_KEY.test(column.key)) row[column.key] = today;
    else if (TIME_KEY.test(column.key)) row[column.key] = "09:00";
    else if (column.key === "slug") row[column.key] = "sample-record";
    else if (/(^|_)?(code|no)$/i.test(column.key)) row[column.key] = "IMP-001";
    else row[column.key] = `Sample ${column.label}`;
  }
  return row;
}

/** Rows shown as the first data line of a CSV template for `key`. */
export function templateSampleRow(key: string): Record<string, string> {
  return buildSampleRow(publicTableColumns(key));
}
