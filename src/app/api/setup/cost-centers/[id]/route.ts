import { costCenters } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: costCenters,
  module: "setup",
  label: "Cost Center",
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
