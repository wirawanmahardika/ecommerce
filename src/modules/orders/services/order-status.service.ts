import { and, eq } from "drizzle-orm";
import type { SessionUser } from "@/src/modules/auth";
import { restoreOrderItemsStock } from "@/src/modules/catalog";
import { createNotification } from "@/src/modules/notifications";
import { releaseVoucherQuota } from "@/src/modules/vouchers";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import type { OrderStatus, PaymentStatus } from "../order.contract";
import { ALLOWED_TRANSITIONS } from "../order.policy";
import { orderItems, orders, orderStatusHistory } from "../schema";
import {
  autoCompleteDeliveredOrders,
  expireOverdueOrders,
} from "./order-maintenance.service";

export async function updateOrderStatus(params: {
  orderId: number;
  nextStatus: OrderStatus;
  actor: SessionUser;
  courier?: string | null;
  trackingNumber?: string | null;
}) {
  const { orderId, nextStatus, actor, courier, trackingNumber } = params;

  await Promise.all([
    expireOverdueOrders({ orderId }),
    autoCompleteDeliveredOrders({ orderId }),
  ]);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!existing) {
      throw new AppError("Pesanan tidak ditemukan", 404);
    }

    // Non-admin users can confirm delivered -> completed OR self-cancel pending unpaid orders
    if (actor.role !== "admin") {
      if (existing.userId !== actor.id) {
        throw new AppError(
          "Tidak memiliki izin mengubah status pesanan ini",
          403
        );
      }

      const isConfirmDelivered =
        existing.status === "delivered" && nextStatus === "completed";
      const isSelfCancel =
        existing.status === "pending" && nextStatus === "cancelled";

      if (!isConfirmDelivered && !isSelfCancel) {
        throw new AppError(
          "Tidak memiliki izin mengubah status pesanan ini",
          403
        );
      }

      if (isSelfCancel) {
        if (
          existing.paymentMethod !== "cod" &&
          (existing.paymentStatus === "waiting_verification" ||
            existing.paymentStatus === "paid")
        ) {
          throw new AppError(
            "Pesanan yang bukti bayarnya sedang diverifikasi atau sudah lunas tidak dapat dibatalkan mandiri. Silakan hubungi admin.",
            400
          );
        }
      }
    }

    const allowedNext = ALLOWED_TRANSITIONS[existing.status] ?? [];
    if (!allowedNext.includes(nextStatus)) {
      throw new AppError(
        `Transisi status dari "${existing.status}" ke "${nextStatus}" tidak diperbolehkan`,
        400
      );
    }

    if (
      nextStatus === "processing" &&
      (existing.paymentMethod === "transfer" ||
        existing.paymentMethod === "qris") &&
      existing.paymentStatus !== "paid"
    ) {
      throw new AppError(
        "Pembayaran Transfer/QRIS harus divalidasi oleh admin terlebih dahulu sebelum pesanan diproses",
        400
      );
    }

    const now = new Date();
    const updatePayload: {
      status: OrderStatus;
      updatedAt: Date;
      courier?: string | null;
      trackingNumber?: string | null;
      deliveredAt?: Date;
      paymentStatus?: PaymentStatus;
      paymentVerifiedAt?: Date;
    } = {
      status: nextStatus,
      updatedAt: now,
    };

    if (nextStatus === "shipped") {
      if (courier !== undefined) {
        updatePayload.courier = courier?.trim() || null;
      }
      if (trackingNumber !== undefined) {
        updatePayload.trackingNumber = trackingNumber?.trim() || null;
      }
    }

    if (nextStatus === "delivered") {
      updatePayload.deliveredAt = now;
    }

    if (nextStatus === "completed" && existing.paymentMethod === "cod") {
      updatePayload.paymentStatus = "paid";
      updatePayload.paymentVerifiedAt = now;
    }

    const [transitioned] = await tx
      .update(orders)
      .set(updatePayload)
      .where(and(eq(orders.id, orderId), eq(orders.status, existing.status)))
      .returning();

    if (!transitioned) {
      throw new AppError(
        "Status pesanan baru saja berubah, silakan muat ulang",
        409
      );
    }

    if (nextStatus === "cancelled") {
      const items = await tx
        .select({
          productId: orderItems.productId,
          variantId: orderItems.variantId,
          variantSku: orderItems.variantSku,
          quantity: orderItems.quantity,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      await restoreOrderItemsStock(tx, items);

      if (transitioned.voucherId != null) {
        await releaseVoucherQuota(
          tx,
          transitioned.voucherId,
          transitioned.userId
        );
      }
    }

    const statusNotes: Record<OrderStatus, string> = {
      pending: "Pesanan menunggu diproses",
      processing: "Pesanan sedang dikemas oleh penjual",
      shipped:
        transitioned.courier || transitioned.trackingNumber
          ? `Pesanan dikirim via ${transitioned.courier || "kurir"}${transitioned.trackingNumber ? ` (Resi: ${transitioned.trackingNumber})` : ""}`
          : "Pesanan telah dikirim",
      delivered: "Pesanan telah tiba di alamat tujuan",
      completed:
        actor.role === "admin"
          ? "Pesanan ditandai selesai oleh admin"
          : "Pesanan dikonfirmasi diterima oleh pembeli",
      cancelled:
        actor.role === "admin"
          ? "Pesanan dibatalkan oleh admin; stok produk dan kuota voucher dikembalikan otomatis"
          : "Pesanan dibatalkan oleh pembeli; stok produk dan kuota voucher dikembalikan otomatis",
    };

    await tx.insert(orderStatusHistory).values({
      orderId: transitioned.id,
      status: nextStatus,
      note: statusNotes[nextStatus],
      actorId: actor.id,
      actorName: actor.username,
    });

    if (actor.role === "admin") {
      const titleByStatus: Partial<Record<OrderStatus, string>> = {
        processing: `Pesanan #${transitioned.id} Sedang Diproses`,
        shipped: `Pesanan #${transitioned.id} Telah Dikirim`,
        delivered: `Pesanan #${transitioned.id} Tiba di Tujuan`,
        completed: `Pesanan #${transitioned.id} Selesai`,
        cancelled: `Pesanan #${transitioned.id} Dibatalkan`,
      };
      await createNotification(tx, {
        audience: "customer",
        userId: transitioned.userId,
        orderId: transitioned.id,
        title: titleByStatus[nextStatus] ?? `Status Pesanan #${transitioned.id}`,
        message: statusNotes[nextStatus],
        link: "/profile?tab=orders",
      });
    } else if (nextStatus === "completed") {
      await createNotification(tx, {
        audience: "admin",
        orderId: transitioned.id,
        title: `Pesanan #${transitioned.id} Diterima Pembeli`,
        message: `Pembeli telah mengonfirmasi penerimaan pesanan #${transitioned.id}.`,
        link: "/admin/orders",
      });
    } else if (nextStatus === "cancelled") {
      await createNotification(tx, {
        audience: "admin",
        orderId: transitioned.id,
        title: `Pesanan #${transitioned.id} Dibatalkan Pembeli`,
        message: `Pembeli membatalkan pesanan #${transitioned.id}. Stok produk dan kuota voucher dikembalikan otomatis.`,
        link: "/admin/orders",
      });
    }

    return transitioned;
  });
}

/**
 * Mengarsipkan pesanan final (completed/cancelled) tanpa menghapus riwayat transaksi
 * agar pembukuan, analitik, dan integritas stok selalu terjaga.
 */
export async function archiveOrder(orderId: number) {
  const [existing] = await db
    .select({
      id: orders.id,
      status: orders.status,
      isArchived: orders.isArchived,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!existing) {
    throw new AppError("Pesanan tidak ditemukan", 404);
  }

  if (existing.status !== "completed" && existing.status !== "cancelled") {
    throw new AppError(
      "Pesanan yang masih aktif tidak dapat diarsipkan. Batalkan atau selesaikan pesanan terlebih dahulu.",
      400
    );
  }

  const [archived] = await db
    .update(orders)
    .set({
      isArchived: !existing.isArchived,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, orderId))
    .returning();

  return archived;
}

export async function deleteOrder(orderId: number) {
  return archiveOrder(orderId);
}
