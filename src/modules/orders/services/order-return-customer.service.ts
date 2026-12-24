import { eq } from "drizzle-orm";
import { assertOwnedUploadUrl } from "@/src/modules/media";
import { createNotification } from "@/src/modules/notifications";
import { getStoreOrderPolicies } from "@/src/modules/settings";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import type { OrderReturnType } from "../order.contract";
import {
  orderItems,
  orderReturns,
  orders,
  orderStatusHistory,
  type OrderReturnItemSnapshot,
} from "../schema";

export async function requestOrderReturn(params: {
  orderId: number;
  userId: string;
  type: OrderReturnType;
  reason: string;
  description: string;
  evidenceUrl?: string | null;
  items?: Array<{ orderItemId: number; quantity: number }>;
  refundBankName?: string | null;
  refundAccountNumber?: string | null;
  refundAccountHolder?: string | null;
}) {
  const {
    orderId,
    userId,
    type,
    reason,
    description,
    evidenceUrl,
    items: requestedItems,
    refundBankName,
    refundAccountNumber,
    refundAccountHolder,
  } = params;

  return db.transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!order) {
      throw new AppError("Pesanan tidak ditemukan", 404);
    }

    if (order.userId !== userId) {
      throw new AppError("Tidak memiliki izin mengakses pesanan ini", 403);
    }

    if (order.status !== "delivered" && order.status !== "completed") {
      throw new AppError(
        "Pengajuan retur/refund hanya dapat dilakukan untuk pesanan yang sudah tiba atau selesai",
        400
      );
    }

    const { returnWindowDays } = await getStoreOrderPolicies(tx);
    const referenceDate = order.deliveredAt ?? order.updatedAt ?? order.createdAt;
    const deadlineMs =
      referenceDate.getTime() + returnWindowDays * 24 * 60 * 60 * 1000;
    if (Date.now() > deadlineMs) {
      throw new AppError(
        `Batas waktu pengajuan retur (${returnWindowDays} hari setelah pesanan diterima) telah berakhir`,
        400
      );
    }

    const [existingReturn] = await tx
      .select({ id: orderReturns.id })
      .from(orderReturns)
      .where(eq(orderReturns.orderId, orderId))
      .limit(1);

    if (existingReturn) {
      throw new AppError(
        "Pesanan ini sudah memiliki pengajuan retur/refund",
        409
      );
    }

    const allOrderItems = await tx
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));

    const itemById = new Map(allOrderItems.map((i) => [i.id, i]));
    const returnSnapshots: OrderReturnItemSnapshot[] = [];

    if (requestedItems && requestedItems.length > 0) {
      const mergedQty = new Map<number, number>();
      for (const req of requestedItems) {
        mergedQty.set(
          req.orderItemId,
          (mergedQty.get(req.orderItemId) ?? 0) + req.quantity
        );
      }

      for (const [orderItemId, qty] of mergedQty.entries()) {
        const oi = itemById.get(orderItemId);
        if (!oi) {
          throw new AppError(
            "Item retur tidak ditemukan pada pesanan ini",
            400
          );
        }
        if (qty <= 0 || qty > oi.quantity) {
          throw new AppError(
            `Jumlah retur untuk ${oi.productName || "produk"} melebihi jumlah pembelian (${oi.quantity})`,
            400
          );
        }
        returnSnapshots.push({
          orderItemId: oi.id,
          productId: oi.productId,
          variantId: oi.variantId,
          productName: oi.productName,
          variantName: oi.variantName,
          quantity: qty,
          unitPrice: oi.unitPrice,
          refundSubtotal: oi.unitPrice * qty,
        });
      }
    } else {
      for (const oi of allOrderItems) {
        returnSnapshots.push({
          orderItemId: oi.id,
          productId: oi.productId,
          variantId: oi.variantId,
          productName: oi.productName,
          variantName: oi.variantName,
          quantity: oi.quantity,
          unitPrice: oi.unitPrice,
          refundSubtotal: oi.totalPrice,
        });
      }
    }

    const totalOrderQty = allOrderItems.reduce((s, i) => s + i.quantity, 0);
    const totalReturnQty = returnSnapshots.reduce((s, i) => s + i.quantity, 0);
    const isFullReturn = totalReturnQty >= totalOrderQty;

    const grossReturnSubtotal = returnSnapshots.reduce(
      (s, i) => s + i.refundSubtotal,
      0
    );
    const proportionalDiscount =
      order.subtotal > 0
        ? Math.round(
            (grossReturnSubtotal / order.subtotal) * (order.discountAmount ?? 0)
          )
        : 0;
    const rawRefund =
      Math.max(0, grossReturnSubtotal - proportionalDiscount) +
      (isFullReturn ? order.shippingFee : 0);
    const refundAmount = Math.min(order.totalAmount, Math.max(0, rawRefund));

    const verifiedEvidenceUrl = evidenceUrl?.trim()
      ? await assertOwnedUploadUrl(tx, {
          url: evidenceUrl,
          folder: "returns",
          owner: { type: "user", id: userId },
        })
      : null;

    const [created] = await tx
      .insert(orderReturns)
      .values({
        orderId,
        userId,
        type,
        reason: reason.trim(),
        description: description.trim(),
        evidenceUrl: verifiedEvidenceUrl,
        items: returnSnapshots,
        refundAmount,
        refundBankName: refundBankName?.trim() || null,
        refundAccountNumber: refundAccountNumber?.trim() || null,
        refundAccountHolder: refundAccountHolder?.trim() || null,
        stockRestored: false,
        status: "requested",
      })
      .returning();

    const itemSummary = isFullReturn
      ? "seluruh item"
      : `${returnSnapshots.length} jenis produk (${totalReturnQty} unit)`;

    await tx.insert(orderStatusHistory).values({
      orderId,
      status: order.status,
      note: `Pembeli mengajukan ${type === "return_refund" ? "Retur & Refund" : "Refund Dana"} (${itemSummary}, estimasi refund Rp ${refundAmount.toLocaleString("id-ID")}): ${reason.trim()}`,
      actorId: userId,
    });

    await createNotification(tx, {
      audience: "admin",
      orderId,
      title: `Pengajuan Retur Baru (#${orderId})`,
      message: `Alasan: ${reason.trim()} (${itemSummary}). Silakan tinjau pengajuan retur/refund pembeli.`,
      link: "/admin/orders",
    });

    return created;
  });
}

export async function submitReturnShipment(params: {
  orderId: number;
  userId: string;
  returnCourier: string;
  returnTrackingNumber: string;
}) {
  const { orderId, userId, returnCourier, returnTrackingNumber } = params;

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orderReturns)
      .where(eq(orderReturns.orderId, orderId))
      .limit(1);

    if (!existing) {
      throw new AppError("Pengajuan retur tidak ditemukan", 404);
    }

    if (existing.userId !== userId) {
      throw new AppError("Tidak memiliki izin memperbarui retur ini", 403);
    }

    if (existing.type !== "return_refund") {
      throw new AppError(
        "Pengajuan refund dana saja tidak memerlukan nomor resi pengembalian",
        400
      );
    }

    if (existing.status !== "approved") {
      throw new AppError(
        "Resi pengembalian barang hanya dapat diisi setelah pengajuan retur disetujui admin",
        400
      );
    }

    const [updated] = await tx
      .update(orderReturns)
      .set({
        returnCourier: returnCourier.trim(),
        returnTrackingNumber: returnTrackingNumber.trim(),
        updatedAt: new Date(),
      })
      .where(eq(orderReturns.id, existing.id))
      .returning();

    const [order] = await tx
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (order) {
      await tx.insert(orderStatusHistory).values({
        orderId,
        status: order.status,
        note: `Pembeli mengirim balik barang retur via ${returnCourier.trim()} (Resi: ${returnTrackingNumber.trim()})`,
        actorId: userId,
      });
    }

    await createNotification(tx, {
      audience: "admin",
      orderId,
      title: `Resi Retur Diisi (#${orderId})`,
      message: `Pembeli telah mengirim barang retur via ${returnCourier.trim()} dengan resi ${returnTrackingNumber.trim()}.`,
      link: "/admin/orders",
    });

    return updated;
  });
}
