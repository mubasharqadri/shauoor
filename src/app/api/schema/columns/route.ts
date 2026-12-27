import { NextRequest, NextResponse } from "next/server";
import { requireAccess } from "@/lib/access";
import { toUserMessage } from "@/lib/api-errors";
import {
  TABLE_REGISTRY,
  buildSampleRow,
  publicTableColumns,
} from "@/lib/table-schema";

/**
 * Full column metadata for one table, so import templates and CSV/Excel/PDF
 * exports contain every column instead of a hand-picked subset.
 *
 * GET /api/schema/columns?table=donors
 *   → { table, label, columns: [{ key, label, dbName, dataType, required, readOnly, hasDefault }],
 *       sampleRow: { … } }
 *
 * GET /api/schema/columns
 *   → { tables: [{ key, label }] } for every table that may be imported/exported.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const requested = (url.searchParams.get("table") || "").trim();

  if (!requested) {
    // Listing the registry only needs any authenticated session; it exposes no data.
    const auth = await requireAccess("dashboard", "view");
    if ("error" in auth) return auth.error;

    return NextResponse.json({
      tables: Object.entries(TABLE_REGISTRY).map(([key, definition]) => ({
        key,
        label: definition.label,
      })),
    });
  }

  const definition = TABLE_REGISTRY[requested];
  if (!definition) {
    return NextResponse.json(
      { error: `Unknown table "${requested}".` },
      { status: 400 }
    );
  }

  const auth = await requireAccess(definition.module, "view");
  if ("error" in auth) return auth.error;

  try {
    const columns = publicTableColumns(requested);
    if (columns.length === 0) {
      return NextResponse.json({ error: `Unknown table "${requested}".` }, { status: 400 });
    }

    return NextResponse.json(
      {
        table: requested,
        label: definition.label,
        columns,
        sampleRow: buildSampleRow(columns),
      },
      { headers: { "Cache-Control": "private, max-age=300" } }
    );
  } catch (err) {
    console.error("GET schema columns error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to read the table definition.") },
      { status: 500 }
    );
  }
}
