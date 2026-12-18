import {
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const mediaOwnerTypeEnum = pgEnum("media_owner_type", ["user", "admin"]);

/**
 * Registri setiap file yang diunggah lewat /api/upload beserta pemiliknya.
 * Dipakai untuk memastikan URL aset yang dikirim client (avatar, bukti bayar,
 * bukti retur) benar-benar hasil unggahan aktor yang sama.
 */
export const mediaUploads = pgTable(
  "media_uploads",
  {
    key: varchar("key", { length: 255 }).primaryKey(),
    folder: varchar("folder", { length: 32 }).notNull(),
    ownerType: mediaOwnerTypeEnum("owner_type").notNull(),
    // Polimorfik (users.id atau admins.id), sengaja tanpa FK
    ownerId: uuid("owner_id").notNull(),
    mimeType: varchar("mime_type", { length: 32 }).notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("media_uploads_owner_idx").on(
      table.ownerType,
      table.ownerId,
      table.createdAt
    ),
  ]
);
