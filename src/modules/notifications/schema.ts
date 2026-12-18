import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "@/src/modules/auth/schema";

export const notificationAudienceEnum = pgEnum("notification_audience", [
  "customer",
  "admin",
]);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    audience: notificationAudienceEnum("audience")
      .notNull()
      .default("customer"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    orderId: integer("order_id"),
    title: varchar("title", { length: 160 }).notNull(),
    message: text("message").notNull(),
    link: varchar("link", { length: 255 }),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("notifications_user_read_idx").on(
      table.userId,
      table.isRead,
      table.createdAt
    ),
    index("notifications_audience_read_idx").on(
      table.audience,
      table.isRead,
      table.createdAt
    ),
  ]
);
