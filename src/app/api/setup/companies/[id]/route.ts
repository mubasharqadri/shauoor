import { companies } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: companies,
  module: "setup",
  label: "Company",
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
