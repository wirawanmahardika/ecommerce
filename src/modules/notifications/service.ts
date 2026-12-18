import { and, count, desc, eq, isNull } from "drizzle-orm";
import { db, type DbExecutor } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { notifications } from "./schema";

export type NotificationAudience =
  (typeof notifications.$inferSelect)["audience"];

export interface CreateNotificationInput {
  audience: NotificationAudience;
  userId?: string | null;
  orderId?: number | null;
  title: string;
  message: string;
  link?: string | null;
}

/**
 * Titik ekstensi untuk integrasi Email / WhatsApp di masa mendatang.
 * Saat ini hanya mencatat notifikasi in-app di database.
 */
export async function createNotification(
  executor: DbExecutor,
  input: CreateNotificationInput
) {
  const [created] = await executor
    .insert(notifications)
    .values({
      audience: input.audience,
      userId: input.audience === "customer" ? (input.userId ?? null) : null,
      orderId: input.orderId ?? null,
      title: input.title.trim().slice(0, 160),
      message: input.message.trim(),
      link: input.link?.trim() || null,
      isRead: false,
    })
    .returning();

  return created;
}

export async function listNotificationsForUser(userId: string, limit = 20) {
  const safeLimit = Math.min(Math.max(1, limit), 50);
  const whereClause = and(
    eq(notifications.audience, "customer"),
    eq(notifications.userId, userId)
  );

  const [items, unreadRow] = await Promise.all([
    db
      .select()
      .from(notifications)
      .where(whereClause)
      .orderBy(desc(notifications.createdAt))
      .limit(safeLimit),
    db
      .select({ total: count() })
      .from(notifications)
      .where(and(whereClause, eq(notifications.isRead, false))),
  ]);

  return {
    items,
    unreadCount: Number(unreadRow[0]?.total ?? 0),
  };
}

export async function listNotificationsForAdmin(limit = 20) {
  const safeLimit = Math.min(Math.max(1, limit), 50);
  const whereClause = and(
    eq(notifications.audience, "admin"),
    isNull(notifications.userId)
  );

  const [items, unreadRow] = await Promise.all([
    db
      .select()
      .from(notifications)
      .where(whereClause)
      .orderBy(desc(notifications.createdAt))
      .limit(safeLimit),
    db
      .select({ total: count() })
      .from(notifications)
      .where(and(whereClause, eq(notifications.isRead, false))),
  ]);

  return {
    items,
    unreadCount: Number(unreadRow[0]?.total ?? 0),
  };
}

export async function markNotificationRead(params: {
  notificationId: number;
  userId: string;
  isAdmin: boolean;
}) {
  const whereClause = params.isAdmin
    ? and(
        eq(notifications.id, params.notificationId),
        eq(notifications.audience, "admin"),
        isNull(notifications.userId)
      )
    : and(
        eq(notifications.id, params.notificationId),
        eq(notifications.audience, "customer"),
        eq(notifications.userId, params.userId)
      );

  const [updated] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(whereClause)
    .returning();

  if (!updated) {
    throw new AppError("Notifikasi tidak ditemukan", 404);
  }

  return updated;
}

export async function markAllNotificationsRead(params: {
  userId: string;
  isAdmin: boolean;
}) {
  const whereClause = params.isAdmin
    ? and(
        eq(notifications.audience, "admin"),
        isNull(notifications.userId),
        eq(notifications.isRead, false)
      )
    : and(
        eq(notifications.audience, "customer"),
        eq(notifications.userId, params.userId),
        eq(notifications.isRead, false)
      );

  const updated = await db
    .update(notifications)
    .set({ isRead: true })
    .where(whereClause)
    .returning({ id: notifications.id });

  return { updatedCount: updated.length };
}
