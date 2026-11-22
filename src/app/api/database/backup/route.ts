import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { requireAccess } from "@/lib/access";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const auth = await requireAccess("database", "view");
  if ("error" in auth) return auth.error;

  const download = new URL(req.url).searchParams.get("download") === "sql";

  const tablesRes = await pool.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
  );

  const stats: Array<{ table: string; rows: number }> = [];
  let sqlDump = `-- Shauoor Welfare Society PostgreSQL Backup\n-- Generated: ${new Date().toISOString()}\n\n`;

  for (const row of tablesRes.rows) {
    const tName = row.table_name;
    const cRes = await pool.query<{ cnt: string }>(`SELECT count(*) AS cnt FROM "${tName}"`);
    const cnt = Number(cRes.rows[0]?.cnt || 0);
    stats.push({ table: tName, rows: cnt });

    if (download && cnt > 0) {
      const dataRes = await pool.query(`SELECT * FROM "${tName}" LIMIT 500`);
      sqlDump += `-- Table: ${tName} (${cnt} rows)\n`;
      for (const r of dataRes.rows) {
        const cols = Object.keys(r).map((c) => `"${c}"`).join(", ");
        const vals = Object.values(r)
          .map((v) =>
            v === null
              ? "NULL"
              : v instanceof Date
              ? `'${v.toISOString()}'`
              : typeof v === "number" || typeof v === "boolean"
              ? String(v)
              : `'${String(typeof v === "object" ? JSON.stringify(v) : v).replace(/'/g, "''")}'`
          )
          .join(", ");
        sqlDump += `INSERT INTO "${tName}" (${cols}) VALUES (${vals});\n`;
      }
      sqlDump += `\n`;
    }
  }

  if (download) {
    await logAudit({
      userId: auth.user.userId,
      userName: auth.user.fullName,
      module: "database",
      action: "export_sql",
      summary: `Exported PostgreSQL backup (${stats.length} tables)`,
    });
    return new NextResponse(sqlDump, {
      headers: {
        "Content-Type": "application/sql",
        "Content-Disposition": `attachment; filename="shauoor-backup-${new Date()
          .toISOString()
          .slice(0, 10)}.sql"`,
      },
    });
  }

  return NextResponse.json({
    tables: stats,
    totalTables: stats.length,
    totalRows: stats.reduce((s, t) => s + t.rows, 0),
  });
}
