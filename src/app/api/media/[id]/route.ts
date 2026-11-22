import { mediaAssets } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: mediaAssets,
  module: "media",
  label: "Media Asset",
});
export const DELETE = h.DELETE;
