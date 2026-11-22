import { employees } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: employees,
  module: "employees",
  label: "Employee",
  searchFields: ["code", "fullName", "designation", "department", "cnic", "status"],
  beforeCreate: async (b) => ({
    ...b,
    probationMonths: Number(b.probationMonths ?? 3),
    salary: String(b.salary ?? "0"),
    commissionHonor: String(b.commissionHonor ?? "0"),
    nadraVerified: Boolean(b.nadraVerified),
  }),
});
export const GET = h.GET;
export const POST = h.POST;
