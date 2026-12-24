import { eq, inArray } from "drizzle-orm";
import type { SessionUser } from "@/src/modules/auth";
import { restoreOrderItemsStock } from "@/src/modules/catalog";
import { createNotification } from "@/src/modules/notifications";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { ALLOWED_RETURN_TRANSITIONS } from "../order.policy";
import {
  orderItems,
  orderReturns,
  orders,
  orderStatusHistory,
} from "../schema";

export async function updateOrderReturnStatus(params: {
  orderId: number;
  status: "approved" | "rejected" | "refunded";
  adminNote?: string | null;
  refundAmount?: number;
  restoreStock?: boolean;
  actor: SessionUser;
}) {
  const { orderId, status, adminNote, refundAmount, restoreStock, actor } =
    params;

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orderReturns)
      .where(eq(orderReturns.orderId, orderId))
      .limit(1);

    if (!existing) {
      throw new AppError("Pengajuan retur tidak ditemukan", 404);
    }

    const allowed = ALLOWED_RETURN_TRANSITIONS[existing.status] ?? [];
    if (!allowed.includes(status)) {
      throw new AppError(
        `Status retur dari "${existing.status}" ke "${status}" tidak diperbolehkan`,
        400
      );
    }

    const [order] = await tx
      .select({ status: orders.status, totalAmount: orders.totalAmount })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    const finalRefundAmount =
      refundAmount !== undefined
        ? Math.min(
            order?.totalAmount ?? existing.refundAmount,
            Math.max(0, refundAmount)
          )
        : existing.refundAmount;

    let didRestoreStock = existing.stockRestored;
    if (status === "refunded" && restoreStock && !existing.stockRestored) {
      if (existing.items && existing.items.length > 0) {
        const orderItemIds = existing.items.map((i) => i.orderItemId);
        const skuRows = await tx
          .select({ id: orderItems.id, variantSku: orderItems.variantSku })
          .from(orderItems)
          .where(inArray(orderItems.id, orderItemIds));
        const skuByOrderItemId = new Map(
          skuRows.map((r) => [r.id, r.variantSku])
        );

        await restoreOrderItemsStock(
          tx,
          existing.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            variantSku: skuByOrderItemId.get(i.orderItemId) ?? null,
            quantity: i.quantity,
          }))
        );
      } else {
        const fallbackItems = await tx
          .select({
            productId: orderItems.productId,
            variantId: orderItems.variantId,
            variantSku: orderItems.variantSku,
            quantity: orderItems.quantity,
          })
          .from(orderItems)
          .where(eq(orderItems.orderId, orderId));

        await restoreOrderItemsStock(tx, fallbackItems);
      }
      didRestoreStock = true;
    }

    const isFinal = status === "rejected" || status === "refunded";
    const cleanedNote = adminNote?.trim() || null;

    const [updated] = await tx
      .update(orderReturns)
      .set({
        status,
        refundAmount: finalRefundAmount,
        stockRestored: didRestoreStock,
        adminNote: cleanedNote ?? existing.adminNote,
        resolvedAt: isFinal ? new Date() : existing.resolvedAt,
        updatedAt: new Date(),
      })
      .where(eq(orderReturns.id, existing.id))
      .returning();

    const stockSuffix =
      status === "refunded" && didRestoreStock && !existing.stockRestored
        ? " (stok barang dikembalikan ke inventori)"
        : "";

    const noteByStatus: Record<typeof status, string> = {
      approved: cleanedNote
        ? `Pengajuan retur/refund disetujui admin: ${cleanedNote}`
        : existing.type === "return_refund"
          ? "Pengajuan retur disetujui admin — silakan kirim barang retur dan isi nomor resi"
          : "Pengajuan refund disetujui admin — menunggu proses pengembalian dana",
      rejected: cleanedNote
        ? `Pengajuan retur/refund ditolak admin: ${cleanedNote}`
        : "Pengajuan retur/refund ditolak admin",
      refunded: cleanedNote
        ? `Dana refund Rp ${finalRefundAmount.toLocaleString("id-ID")} telah dikembalikan: ${cleanedNote}${stockSuffix}`
        : `Dana refund Rp ${finalRefundAmount.toLocaleString("id-ID")} telah selesai dikembalikan ke pembeli${stockSuffix}`,
    };

    const titleByStatus: Record<typeof status, string> = {
      approved: `Retur #${orderId} Disetujui`,
      rejected: `Retur #${orderId} Ditolak`,
      refunded: `Refund #${orderId} Selesai`,
    };

    if (order) {
      await tx.insert(orderStatusHistory).values({
        orderId,
        status: order.status,
        note: noteByStatus[status],
        actorId: actor.id,
        actorName: actor.username,
      });
    }

    await createNotification(tx, {
      audience: "customer",
      userId: existing.userId,
      orderId,
      title: titleByStatus[status],
      message: noteByStatus[status],
      link: "/profile?tab=orders",
    });

    return updated;
  });
}
