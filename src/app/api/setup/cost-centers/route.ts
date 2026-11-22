import { costCenters } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: costCenters,
  module: "setup",
  label: "Cost Center",
  searchFields: ["code", "name", "description"],
  defaultOrder: "asc",
});
export const GET = h.GET;
export const POST = h.POST;
