import { mediaAssets } from "@/db/schema";
import { createCrudHandlers } from "@/lib/crud";

const h = createCrudHandlers({
  table: mediaAssets,
  module: "media",
  label: "Media Asset",
  searchFields: ["title", "linkType", "linkLabel", "mediaType"],
  beforeCreate: async (b) => ({
    ...b,
    linkId: b.linkId ? Number(b.linkId) : null,
  }),
});
export const GET = h.GET;
export const POST = h.POST;
