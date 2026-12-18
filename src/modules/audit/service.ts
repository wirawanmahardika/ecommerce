import { and, count, desc, eq, type SQL } from "drizzle-orm";
import { db } from "@/src/shared/db";
import {
  buildPaginationMeta,
  type PaginationParams,
} from "@/src/shared/lib/response";
import { adminAuditLogs } from "./schema";

export interface RecordAdminAuditInput {
  adminId: string;
  adminUsername: string;
  action: string;
  targetType: string;
  targetId?: string | number | null;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

/**
 * Mencatat aksi admin ke `admin_audit_logs` secara non-blocking terhadap error tak terduga
 * (kegagalan audit dicatat ke log server agar tidak membatalkan transaksi yang sudah sukses).
 */
export async function recordAdminAuditLog(
  input: RecordAdminAuditInput
): Promise<void> {
  try {
    await db.insert(adminAuditLogs).values({
      adminId: input.adminId,
      adminUsername: input.adminUsername.slice(0, 50),
      action: input.action.slice(0, 80),
      targetType: input.targetType.slice(0, 50),
      targetId:
        input.targetId != null ? String(input.targetId).slice(0, 100) : null,
      details: input.details ?? null,
      ipAddress: input.ipAddress ? input.ipAddress.slice(0, 64) : null,
    });
  } catch (err) {
    console.error("[AdminAuditLog] Gagal mencatat audit log:", err);
  }
}

export async function listAdminAuditLogs(
  filters: { action?: string | null; targetType?: string | null },
  pagination: PaginationParams
) {
  const conditions: SQL[] = [];
  if (filters.action?.trim()) {
    conditions.push(eq(adminAuditLogs.action, filters.action.trim()));
  }
  if (filters.targetType?.trim()) {
    conditions.push(eq(adminAuditLogs.targetType, filters.targetType.trim()));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult, rows] = await Promise.all([
    db.select({ total: count() }).from(adminAuditLogs).where(whereClause),
    db
      .select()
      .from(adminAuditLogs)
      .where(whereClause)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(pagination.limit)
      .offset(pagination.offset),
  ]);

  const total = Number(countResult[0]?.total ?? 0);
  return {
    items: rows,
    meta: buildPaginationMeta(total, pagination.page, pagination.limit),
  };
}
