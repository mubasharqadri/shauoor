import { attendanceLogs } from "@/db/schema";
import { createCrudItemHandlers } from "@/lib/crud";

const h = createCrudItemHandlers({
  table: attendanceLogs,
  module: "attendance",
  label: "Attendance",
});
export const DELETE = h.DELETE;
