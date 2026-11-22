import { countries } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: countries,
  module: "setup",
  label: "Country",
});
export const GET = h.GET;
export const PATCH = h.PATCH;
export const DELETE = h.DELETE;
