import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { requireAccess } from "@/lib/access";
import { count, gte, lte, sql } from "drizzle-orm";
import {
  buildListResult,
  combine,
  containsSearch,
  exactFilter,
  orderByColumn,
  pageWindow,
  parseListParams,
} from "@/lib/list-query";
import { toUserMessage } from "@/lib/api-errors";

export async function GET(req: NextRequest) {
  const auth = await requireAccess("audit", "view");
  if ("error" in auth) return auth.error;

  try {
    const url = new URL(req.url);
    const params = parseListParams(url, {
      defaultPageSize: 50,
      allowedSorts: ["id", "createdAt", "module", "action", "userName"],
      defaultSort: "createdAt",
      defaultDir: "desc",
      allowedFilters: ["module", "action"],
    });

    // Accept both `user=…` and the list-query `filter_user=…` spelling.
    const paramOf = (name: string) =>
      (url.searchParams.get(name) ?? url.searchParams.get(`filter_${name}`) ?? "").trim();

    const from = paramOf("from");
    const to = paramOf("to");
    const recordId = paramOf("recordId");
    const user = paramOf("user");

    const where = combine([
      containsSearch(params.q, [
        auditLogs.module,
        auditLogs.action,
        auditLogs.userName,
        auditLogs.summary,
        auditLogs.recordId,
      ]),
      params.filters.module ? exactFilter(auditLogs.module, params.filters.module) : undefined,
      params.filters.action ? exactFilter(auditLogs.action, params.filters.action) : undefined,
      user ? containsSearch(user, [auditLogs.userName]) : undefined,
      recordId ? exactFilter(auditLogs.recordId, recordId) : undefined,
      from ? gte(sql`${auditLogs.createdAt}::date`, sql`${from}::date`) : undefined,
      to ? lte(sql`${auditLogs.createdAt}::date`, sql`${to}::date`) : undefined,
    ]);

    const sortColumn =
      params.sortKey === "module"
        ? auditLogs.module
        : params.sortKey === "action"
          ? auditLogs.action
          : params.sortKey === "userName"
            ? auditLogs.userName
            : params.sortKey === "createdAt"
              ? auditLogs.createdAt
              : auditLogs.id;

    const { limit, offset } = pageWindow(params);

    const [rows, totalRows] = await Promise.all([
      db
        .select()
        .from(auditLogs)
        .where(where)
        .orderBy(orderByColumn(sortColumn, params.sortDir))
        .limit(limit)
        .offset(offset),
      db.select({ value: count() }).from(auditLogs).where(where),
    ]);

    return NextResponse.json(
      buildListResult(rows, Number(totalRows[0]?.value ?? 0), params)
    );
  } catch (err) {
    console.error("GET audit log error:", err);
    return NextResponse.json(
      { error: toUserMessage(err, "Failed to fetch the audit log.") },
      { status: 500 }
    );
  }
}
