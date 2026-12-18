import { index, integer, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

/**
 * Tabel rate limiting berbasis PostgreSQL (fixed window atomik).
 * Kolom `key` menyimpan hash SHA-256 dari kombinasi scope/IP/identifier
 * agar tidak menyimpan email atau IP mentah di database.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: varchar("key", { length: 128 }).primaryKey(),
    count: integer("count").notNull().default(1),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("rate_limits_reset_at_idx").on(table.resetAt)]
);
