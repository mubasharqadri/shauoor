import { countries } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: countries,
  module: "setup",
  label: "Country",
  searchFields: ["name", "isoCode"],
  defaultOrder: "asc",
});
export const GET = h.GET;
export const POST = h.POST;
