import { employees } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: employees,
  module: "employees",
  label: "Employee",
  beforeUpdate: async (_id, b) => ({
    ...b,
    ...(b.probationMonths !== undefined ? { probationMonths: Number(b.probationMonths) } : {}),
    ...(b.salary !== undefined ? { salary: String(b.salary) } : {}),
  }),
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
