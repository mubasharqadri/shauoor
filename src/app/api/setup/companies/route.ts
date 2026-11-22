import { companies } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: companies,
  module: "setup",
  label: "Company",
  searchFields: ["name", "city", "regNo", "ntn"],
});
export const GET = h.GET;
export const POST = h.POST;
