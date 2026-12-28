export const PERMISSION_MODULES = [
  { key: "dashboard", label: "ERP Dashboard", group: "Overview" },
  { key: "donors", label: "Donors", group: "Donations" },
  { key: "donees", label: "Donees", group: "Donations" },
  { key: "case_coordinators", label: "Case Coordinators", group: "Donations" },
  { key: "receipts", label: "Donation Receipts", group: "Donations" },
  { key: "disbursements", label: "Disbursements", group: "Donations" },
  { key: "campaigns", label: "CRM Campaigns", group: "CRM" },
  { key: "leads", label: "CRM Leads", group: "CRM" },
  { key: "crm_reports", label: "CRM Reports", group: "CRM" },
  { key: "employees", label: "Employees", group: "HRM" },
  { key: "attendance", label: "Attendance", group: "HRM" },
  { key: "leaves", label: "Leaves", group: "HRM" },
  { key: "salaries", label: "Salaries & Payroll", group: "HRM" },
  { key: "advances", label: "Employee Advances", group: "HRM" },
  { key: "loans", label: "Employee Loans", group: "HRM" },
  { key: "hrm_reports", label: "HRM Reports", group: "HRM" },
  { key: "accounts", label: "Chart of Accounts", group: "Accounting" },
  { key: "vouchers", label: "Vouchers", group: "Accounting" },
  { key: "accounting_reports", label: "Financial Statements", group: "Accounting" },
  { key: "analytical", label: "Analytical Distribution", group: "Accounting" },
  { key: "partners", label: "Partner Ledger", group: "Accounting" },
  { key: "missions", label: "Field Missions", group: "Field Ops" },
  { key: "posts", label: "Posts & Columns", group: "Content & Media" },
  { key: "media", label: "Media Library", group: "Content & Media" },
  { key: "vendors", label: "Vendors", group: "Content & Media" },
  { key: "users", label: "Users", group: "Administration" },
  { key: "roles", label: "Roles & Rights", group: "Administration" },
  { key: "audit", label: "Audit Log", group: "Administration" },
  { key: "setup", label: "Setup & Locations", group: "Setup" },
  { key: "database", label: "Database Backup & Upload", group: "Database" },
] as const;

export const PERMISSION_ACTIONS = [
  "view",
  "create",
  "edit",
  "delete",
  "print",
  "import",
  "cancel",
] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export function hasPermission(
  userPermissions: string[] | null | undefined,
  module: string,
  action: string
): boolean {
  if (!userPermissions || userPermissions.length === 0) return false;
  if (userPermissions.includes("*")) return true;
  if (userPermissions.includes(`${module}.*`)) return true;
  if (userPermissions.includes(`*.${action}`)) return true;
  if (userPermissions.includes(`${module}.${action}`)) return true;
  return false;
}
