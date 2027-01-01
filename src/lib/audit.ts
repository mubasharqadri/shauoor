import { db,isFinancialTransactionBound } from "@/db";
import { auditLogs } from "@/db/schema";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordHash",
  "password_hash",
  "token",
  "secret",
]);

export function maskValue(key: string, value: unknown): unknown {
  if (SENSITIVE_KEYS.has(key)) {
    return value ? "********" : "";
  }
  return value;
}

export function diffRows(
  oldRow: Record<string, unknown> | null | undefined,
  newRow: Record<string, unknown> | null | undefined
): Record<string, { old: unknown; new: unknown }> {
  const changes: Record<string, { old: unknown; new: unknown }> = {};
  const keys = new Set([
    ...Object.keys(oldRow || {}),
    ...Object.keys(newRow || {}),
  ]);

  for (const key of keys) {
    if (key === "updatedAt" || key === "createdAt") continue;
    const oldVal = oldRow ? oldRow[key] : undefined;
    const newVal = newRow ? newRow[key] : undefined;
    const oldStr = oldVal === undefined ? "" : JSON.stringify(oldVal);
    const newStr = newVal === undefined ? "" : JSON.stringify(newVal);
    if (oldStr !== newStr) {
      changes[key] = {
        old: maskValue(key, oldVal ?? null),
        new: maskValue(key, newVal ?? null),
      };
    }
  }
  return changes;
}

export async function logAudit(params: {
  userId?: number | null;
  userName?: string;
  module: string;
  action: string;
  recordId?: string | number;
  summary?: string;
  changes?: Record<string, { old: unknown; new: unknown }>;
  ipAddress?: string;
}) {
  try {
    await db.insert(auditLogs).values({
      userId: params.userId ?? null,
      userName: params.userName || "System",
      module: params.module,
      action: params.action,
      recordId: params.recordId !== undefined ? String(params.recordId) : "",
      summary: params.summary || `${params.action} in ${params.module}`,
      changes: params.changes || {},
      ipAddress: params.ipAddress || "127.0.0.1",
    });
  } catch (err) {
    if(isFinancialTransactionBound())throw err;
    console.error("Audit log insert failed");
  }
}
