import { and, asc, eq, inArray, isNotNull, lte } from "drizzle-orm";
import { restoreOrderItemsStock } from "@/src/modules/catalog";
import { createNotification } from "@/src/modules/notifications";
import { getStoreOrderPolicies } from "@/src/modules/settings";
import { releaseVoucherQuota } from "@/src/modules/vouchers";
import { db } from "@/src/shared/db";
import type { OrderStatus, PaymentStatus } from "../order.contract";
import {
  EXPIRABLE_PAYMENT_METHODS,
  EXPIRABLE_PAYMENT_STATUSES,
} from "../order.policy";
import {
  orderItems,
  orderReturns,
  orders,
  orderStatusHistory,
} from "../schema";

export async function expireOverdueOrders(options?: {
  userId?: string;
  orderId?: number;
}): Promise<{ expiredCount: number; expiredOrderIds: number[] }> {
  const now = new Date();
  const conditions = [
    eq(orders.status, "pending"),
    inArray(orders.paymentMethod, EXPIRABLE_PAYMENT_METHODS),
    inArray(orders.paymentStatus, EXPIRABLE_PAYMENT_STATUSES),
    isNotNull(orders.paymentExpiresAt),
    lte(orders.paymentExpiresAt, now),
  ];

  if (options?.userId) {
    conditions.push(eq(orders.userId, options.userId));
  }
  if (options?.orderId != null) {
    conditions.push(eq(orders.id, options.orderId));
  }

  const candidates = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(...conditions))
    .orderBy(asc(orders.id))
    .limit(200);

  if (candidates.length === 0) {
    return { expiredCount: 0, expiredOrderIds: [] };
  }

  const expiredOrderIds = await db.transaction(async (tx) => {
    const cancelledIds: number[] = [];

    for (const candidate of candidates) {
      const [transitioned] = await tx
        .update(orders)
        .set({
          status: "cancelled",
          updatedAt: now,
        })
        .where(
          and(
            eq(orders.id, candidate.id),
            eq(orders.status, "pending"),
            inArray(orders.paymentMethod, EXPIRABLE_PAYMENT_METHODS),
            inArray(orders.paymentStatus, EXPIRABLE_PAYMENT_STATUSES),
            isNotNull(orders.paymentExpiresAt),
            lte(orders.paymentExpiresAt, now)
          )
        )
        .returning({
          id: orders.id,
          userId: orders.userId,
          voucherId: orders.voucherId,
        });

      if (!transitioned) {
        continue;
      }

      const items = await tx
        .select({
          productId: orderItems.productId,
          variantId: orderItems.variantId,
          variantSku: orderItems.variantSku,
          quantity: orderItems.quantity,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, transitioned.id));

      await restoreOrderItemsStock(tx, items);

      if (transitioned.voucherId != null) {
        await releaseVoucherQuota(
          tx,
          transitioned.voucherId,
          transitioned.userId
        );
      }

      await tx.insert(orderStatusHistory).values({
        orderId: transitioned.id,
        status: "cancelled",
        note: "Pesanan dibatalkan otomatis karena melewati batas waktu pembayaran; stok produk dikembalikan otomatis",
        actorName: "Sistem",
      });

      await createNotification(tx, {
        audience: "customer",
        userId: transitioned.userId,
        orderId: transitioned.id,
        title: `Pesanan #${transitioned.id} Dibatalkan Otomatis`,
        message:
          "Batas waktu pembayaran telah berakhir sehingga pesanan dibatalkan otomatis.",
        link: "/profile?tab=orders",
      });

      await createNotification(tx, {
        audience: "admin",
        orderId: transitioned.id,
        title: `Pesanan #${transitioned.id} Kedaluwarsa`,
        message:
          "Pesanan dibatalkan otomatis karena melewati batas bayar. Stok & kuota voucher dikembalikan.",
        link: "/admin/orders",
      });

      cancelledIds.push(transitioned.id);
    }

    return cancelledIds;
  });

  return {
    expiredCount: expiredOrderIds.length,
    expiredOrderIds,
  };
}

export async function autoCompleteDeliveredOrders(options?: {
  userId?: string;
  orderId?: number;
}): Promise<{ completedCount: number; completedOrderIds: number[] }> {
  const { autoCompleteDays } = await getStoreOrderPolicies();
  const now = new Date();
  const cutoff = new Date(
    now.getTime() - autoCompleteDays * 24 * 60 * 60 * 1000
  );

  const conditions = [
    eq(orders.status, "delivered"),
    isNotNull(orders.deliveredAt),
    lte(orders.deliveredAt, cutoff),
  ];

  if (options?.userId) {
    conditions.push(eq(orders.userId, options.userId));
  }
  if (options?.orderId != null) {
    conditions.push(eq(orders.id, options.orderId));
  }

  const candidates = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(...conditions))
    .orderBy(asc(orders.id))
    .limit(200);

  if (candidates.length === 0) {
    return { completedCount: 0, completedOrderIds: [] };
  }

  const candidateIds = candidates.map((c) => c.id);
  const activeReturns = await db
    .select({ orderId: orderReturns.orderId })
    .from(orderReturns)
    .where(
      and(
        inArray(orderReturns.orderId, candidateIds),
        inArray(orderReturns.status, ["requested", "approved"])
      )
    );

  const blockedOrderIds = new Set(activeReturns.map((r) => r.orderId));
  const eligibleCandidates = candidates.filter(
    (c) => !blockedOrderIds.has(c.id)
  );

  if (eligibleCandidates.length === 0) {
    return { completedCount: 0, completedOrderIds: [] };
  }

  const completedOrderIds = await db.transaction(async (tx) => {
    const doneIds: number[] = [];

    for (const candidate of eligibleCandidates) {
      const [existing] = await tx
        .select({
          id: orders.id,
          userId: orders.userId,
          paymentMethod: orders.paymentMethod,
        })
        .from(orders)
        .where(and(eq(orders.id, candidate.id), eq(orders.status, "delivered")))
        .limit(1);

      if (!existing) continue;

      const updateSet: {
        status: OrderStatus;
        updatedAt: Date;
        paymentStatus?: PaymentStatus;
        paymentVerifiedAt?: Date;
      } = {
        status: "completed",
        updatedAt: now,
      };

      if (existing.paymentMethod === "cod") {
        updateSet.paymentStatus = "paid";
        updateSet.paymentVerifiedAt = now;
      }

      const [transitioned] = await tx
        .update(orders)
        .set(updateSet)
        .where(and(eq(orders.id, candidate.id), eq(orders.status, "delivered")))
        .returning({ id: orders.id, userId: orders.userId });

      if (!transitioned) continue;

      await tx.insert(orderStatusHistory).values({
        orderId: transitioned.id,
        status: "completed",
        note: `Pesanan diselesaikan otomatis setelah ${autoCompleteDays} hari tiba tanpa komplain`,
        actorName: "Sistem",
      });

      await createNotification(tx, {
        audience: "customer",
        userId: transitioned.userId,
        orderId: transitioned.id,
        title: `Pesanan #${transitioned.id} Selesai Otomatis`,
        message: `Pesanan telah ditandai selesai otomatis setelah ${autoCompleteDays} hari diterima. Kamu kini dapat memberikan ulasan produk.`,
        link: "/profile?tab=orders",
      });

      await createNotification(tx, {
        audience: "admin",
        orderId: transitioned.id,
        title: `Pesanan #${transitioned.id} Selesai Otomatis`,
        message: `Pesanan melewati masa konfirmasi ${autoCompleteDays} hari dan otomatis berstatus selesai.`,
        link: "/admin/orders",
      });

      doneIds.push(transitioned.id);
    }

    return doneIds;
  });

  return {
    completedCount: completedOrderIds.length,
    completedOrderIds,
  };
}
