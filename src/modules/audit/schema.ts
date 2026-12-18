import {
  index,
  jsonb,
  pgTable,
  serial,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { admins } from "@/src/modules/auth/schema";

/**
 * Audit trail untuk aksi sensitif admin (login, validasi pembayaran,
 * ubah status/arsip pesanan, retur, hapus customer, ubah pengaturan, voucher).
 */
export const adminAuditLogs = pgTable(
  "admin_audit_logs",
  {
    id: serial("id").primaryKey(),
    adminId: uuid("admin_id").references(() => admins.id, {
      onDelete: "set null",
    }),
    adminUsername: varchar("admin_username", { length: 50 }).notNull(),
    action: varchar("action", { length: 80 }).notNull(),
    targetType: varchar("target_type", { length: 50 }).notNull(),
    targetId: varchar("target_id", { length: 100 }),
    details: jsonb("details").$type<Record<string, unknown> | null>(),
    ipAddress: varchar("ip_address", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("admin_audit_logs_created_at_idx").on(table.createdAt),
    index("admin_audit_logs_action_idx").on(table.action, table.createdAt),
    index("admin_audit_logs_admin_idx").on(table.adminId, table.createdAt),
  ]
);
