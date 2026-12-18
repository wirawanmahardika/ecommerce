import { and, count, desc, eq, isNull } from "drizzle-orm";
import { db, type DbExecutor } from "@/src/shared/db";
import { isProduction } from "@/src/shared/lib/env";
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
  emailTo?: string | null;
}

export interface TransactionalEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Mengirim email transaksional melalui Resend jika RESEND_API_KEY dikonfigurasi.
 * Di lingkungan lokal tanpa API key, mencatat log agar alur tetap berjalan mulus.
 * Di production tanpa API key, melempar error agar token sensitif tidak bocor ke log.
 */
export async function sendTransactionalEmail(
  input: TransactionalEmailInput
): Promise<{ delivered: boolean; provider: "resend" | "console" }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.EMAIL_FROM?.trim() || "TokoSedia <no-reply@tokosedia.local>";

  if (!apiKey) {
    if (isProduction) {
      console.error(
        `[Email:Production] RESEND_API_KEY belum dikonfigurasi; email "${input.subject}" tidak terkirim.`
      );
      throw new AppError(
        "Layanan email belum dikonfigurasi. Hubungi administrator.",
        503
      );
    }

    console.info(
      `[Email:Console] To: ${input.to} | Subject: ${input.subject}\n${input.text}`
    );
    return { delivered: false, provider: "console" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [input.to],
        subject: input.subject,
        text: input.text,
        ...(input.html ? { html: input.html } : {}),
      }),
    });
    return { delivered: res.ok, provider: "resend" };
  } catch (err) {
    console.error("[Email:Resend] Gagal mengirim email:", err);
    return { delivered: false, provider: "resend" };
  }
}

function dispatchExternalNotificationHook(payload: {
  id: number;
  audience: NotificationAudience;
  userId: string | null;
  orderId: number | null;
  title: string;
  message: string;
  link: string | null;
  emailTo?: string | null;
}) {
  const webhookUrl =
    process.env.NOTIFICATION_WEBHOOK_URL?.trim() ||
    process.env.WHATSAPP_WEBHOOK_URL?.trim();

  if (webhookUrl) {
    queueMicrotask(() => {
      fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.NOTIFICATION_WEBHOOK_SECRET
            ? {
                "X-Webhook-Secret": process.env.NOTIFICATION_WEBHOOK_SECRET,
              }
            : {}),
        },
        body: JSON.stringify({
          event: "notification.created",
          timestamp: new Date().toISOString(),
          data: payload,
        }),
      }).catch((err) => {
        console.error("[NotificationWebhook] Gagal mengirim webhook:", err);
      });
    });
  }

  if (payload.emailTo && process.env.RESEND_API_KEY?.trim()) {
    queueMicrotask(() => {
      sendTransactionalEmail({
        to: payload.emailTo!,
        subject: payload.title,
        text: payload.message,
      }).catch(() => {});
    });
  }
}

/**
 * Mencatat notifikasi in-app di database dan meneruskan ke kanal eksternal
 * (Email via RESEND_API_KEY atau Webhook WhatsApp/Slack via NOTIFICATION_WEBHOOK_URL)
 * secara non-blocking bila dikonfigurasi.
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

  dispatchExternalNotificationHook({
    id: created.id,
    audience: created.audience,
    userId: created.userId,
    orderId: created.orderId,
    title: created.title,
    message: created.message,
    link: created.link,
    emailTo: input.emailTo ?? null,
  });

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
