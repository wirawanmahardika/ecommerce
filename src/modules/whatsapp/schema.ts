import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "@/src/modules/auth/schema";

/**
 * Menyimpan kredensial dan signal keys sesi WhatsApp Web (Baileys)
 * di PostgreSQL agar koneksi yang di-scan Admin bertahan saat server restart.
 */
export const whatsappAuthState = pgTable("whatsapp_auth_state", {
  key: varchar("key", { length: 255 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/**
 * Menyimpan kode OTP WhatsApp dalam bentuk SHA-256 hash untuk validasi nomor pelanggan.
 */
export const whatsappOtps = pgTable(
  "whatsapp_otps",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    phoneNumber: varchar("phone_number", { length: 20 }).notNull(),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("whatsapp_otps_user_id_idx").on(table.userId),
    index("whatsapp_otps_expires_at_idx").on(table.expiresAt),
  ]
);
