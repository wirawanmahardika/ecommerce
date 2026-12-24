import { eq } from "drizzle-orm";
import type { SessionUser } from "@/src/modules/auth";
import { assertOwnedUploadUrl } from "@/src/modules/media";
import { createNotification } from "@/src/modules/notifications";
import { getStorePaymentExpiryHours } from "@/src/modules/settings";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls } from "@/src/shared/lib/s3";
import {
  computePaymentExpiryDate,
  PAYMENT_METHOD_LABELS,
} from "../order.policy";
import { orders, orderStatusHistory } from "../schema";
import { expireOverdueOrders } from "./order-maintenance.service";

export async function submitPaymentProof(params: {
  orderId: number;
  userId: string;
  paymentProofUrl: string;
}) {
  const { orderId, userId, paymentProofUrl } = params;

  await expireOverdueOrders({ orderId });

  const { updated, previousProofUrl } = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!existing) {
      throw new AppError("Pesanan tidak ditemukan", 404);
    }

    if (existing.userId !== userId) {
      throw new AppError("Tidak memiliki izin mengakses pesanan ini", 403);
    }

    if (existing.status !== "pending") {
      if (
        existing.status === "cancelled" &&
        existing.paymentExpiresAt &&
        existing.paymentExpiresAt <= new Date()
      ) {
        throw new AppError(
          "Batas waktu pembayaran telah berakhir dan pesanan dibatalkan otomatis",
          400
        );
      }
      throw new AppError(
        "Bukti pembayaran hanya dapat diunggah untuk pesanan berstatus pending",
        400
      );
    }

    if (existing.paymentMethod === "cod") {
      throw new AppError(
        "Pesanan COD tidak memerlukan upload bukti pembayaran",
        400
      );
    }

    if (existing.paymentStatus === "paid") {
      throw new AppError("Pembayaran pesanan ini sudah tervalidasi", 400);
    }

    const verifiedProofUrl = await assertOwnedUploadUrl(tx, {
      url: paymentProofUrl,
      folder: "payments",
      owner: { type: "user", id: userId },
    });

    const [saved] = await tx
      .update(orders)
      .set({
        paymentProofUrl: verifiedProofUrl,
        paymentStatus: "waiting_verification",
        paymentNote: null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId))
      .returning();

    await tx.insert(orderStatusHistory).values({
      orderId: saved.id,
      status: saved.status,
      note: `Bukti pembayaran (${PAYMENT_METHOD_LABELS[saved.paymentMethod]}) diunggah oleh pembeli — menunggu validasi admin`,
      actorId: userId,
    });

    await createNotification(tx, {
      audience: "admin",
      orderId: saved.id,
      title: `Bukti Bayar Diunggah (#${saved.id})`,
      message: `Pembeli mengunggah bukti pembayaran (${PAYMENT_METHOD_LABELS[saved.paymentMethod]}). Silakan validasi.`,
      link: "/admin/orders",
    });

    return {
      updated: saved,
      previousProofUrl: existing.paymentProofUrl,
    };
  });

  if (previousProofUrl && previousProofUrl !== updated.paymentProofUrl) {
    await cleanupReplacedS3Urls([previousProofUrl], [updated.paymentProofUrl]);
  }

  return updated;
}

export async function validateOrderPayment(params: {
  orderId: number;
  action: "approve" | "reject";
  note?: string | null;
  actor: SessionUser;
}) {
  const { orderId, action, note, actor } = params;

  await expireOverdueOrders({ orderId });

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!existing) {
      throw new AppError("Pesanan tidak ditemukan", 404);
    }

    if (existing.status !== "pending") {
      throw new AppError(
        "Validasi pembayaran hanya berlaku untuk pesanan berstatus pending",
        400
      );
    }

    if (existing.paymentMethod === "cod") {
      throw new AppError(
        "Pesanan COD tidak memerlukan validasi bukti pembayaran",
        400
      );
    }

    if (action === "approve") {
      if (!existing.paymentProofUrl) {
        throw new AppError("Pembeli belum mengunggah bukti pembayaran", 400);
      }

      const [saved] = await tx
        .update(orders)
        .set({
          paymentStatus: "paid",
          paymentVerifiedAt: new Date(),
          paymentNote: note?.trim() || null,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId))
        .returning();

      await tx.insert(orderStatusHistory).values({
        orderId: saved.id,
        status: saved.status,
        note: note?.trim()
          ? `Pembayaran divalidasi (Lunas) oleh admin: ${note.trim()}`
          : "Pembayaran divalidasi (Lunas) oleh admin — pesanan siap diproses",
        actorId: actor.id,
        actorName: actor.username,
      });

      await createNotification(tx, {
        audience: "customer",
        userId: saved.userId,
        orderId: saved.id,
        title: `Pembayaran #${saved.id} Terverifikasi`,
        message:
          "Pembayaran kamu sudah divalidasi (Lunas). Pesanan segera diproses.",
        link: "/profile?tab=orders",
      });

      return saved;
    }

    const rejectReason =
      note?.trim() || "Bukti pembayaran ditolak, silakan unggah ulang";
    const paymentExpiryHours = await getStorePaymentExpiryHours(tx);
    const refreshedExpiry = computePaymentExpiryDate(paymentExpiryHours);

    const [saved] = await tx
      .update(orders)
      .set({
        paymentStatus: "rejected",
        paymentVerifiedAt: null,
        paymentNote: rejectReason,
        paymentExpiresAt: refreshedExpiry,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId))
      .returning();

    await tx.insert(orderStatusHistory).values({
      orderId: saved.id,
      status: saved.status,
      note: `Bukti pembayaran ditolak oleh admin: ${rejectReason} (batas unggah ulang ${paymentExpiryHours} jam)`,
      actorId: actor.id,
      actorName: actor.username,
    });

    await createNotification(tx, {
      audience: "customer",
      userId: saved.userId,
      orderId: saved.id,
      title: `Bukti Bayar #${saved.id} Ditolak`,
      message: `${rejectReason}. Silakan unggah ulang bukti dalam ${paymentExpiryHours} jam.`,
      link: "/profile?tab=orders",
    });

    return saved;
  });
}
