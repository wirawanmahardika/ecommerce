import {
  and,
  asc,
  count,
  eq,
  gte,
  inArray,
  isNotNull,
  lte,
  ne,
  sql,
  sum,
} from "drizzle-orm";
import {
  formatSavedAddress,
  getUserAddressForCheckout,
} from "@/src/modules/addresses";
import {
  assertUserWhatsAppVerified,
  type SessionUser,
} from "@/src/modules/auth";
import { assertOwnedUploadUrl } from "@/src/modules/media";
import { clearUserCart, getCartCheckoutItems } from "@/src/modules/cart";
import {
  reserveOrderItemsStock,
  restoreOrderItemsStock,
} from "@/src/modules/catalog";
import {
  claimVoucherForOrder,
  releaseVoucherQuota,
} from "@/src/modules/vouchers";
import { createNotification } from "@/src/modules/notifications";
import {
  getStoreOrderPolicies,
  getStorePaymentExpiryHours,
  getStoreShippingConfig,
} from "@/src/modules/settings";
import { db, type DbTransaction } from "@/src/shared/db";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls } from "@/src/shared/lib/s3";
import {
  calculateShippingQuote,
  type ShippingServiceId,
} from "@/src/shared/lib/shipping";
import {
  orderItems,
  orderReturns,
  orders,
  orderStatusHistory,
  type OrderReturnItemSnapshot,
} from "./schema";

export type OrderStatus = (typeof orders.$inferSelect)["status"];
export type PaymentMethod = (typeof orders.$inferSelect)["paymentMethod"];
export type PaymentStatus = (typeof orders.$inferSelect)["paymentStatus"];
export type OrderReturnStatus = (typeof orderReturns.$inferSelect)["status"];
export type OrderReturnType = (typeof orderReturns.$inferSelect)["type"];

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: "COD (Bayar di Tempat)",
  transfer: "Transfer Bank",
  qris: "QRIS",
};

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
};

const EXPIRABLE_PAYMENT_METHODS: PaymentMethod[] = ["transfer", "qris"];
const EXPIRABLE_PAYMENT_STATUSES: PaymentStatus[] = ["unpaid", "rejected"];

function computePaymentExpiryDate(
  hours: number,
  from: Date = new Date()
): Date {
  return new Date(from.getTime() + hours * 60 * 60 * 1000);
}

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

export async function getOrderDetailForActor(
  orderId: number,
  actor: SessionUser
) {
  await Promise.all([
    expireOverdueOrders({ orderId }),
    autoCompleteDeliveredOrders({ orderId }),
  ]);

  const order = await db.query.orders.findFirst({
    where: { id: orderId },
    with: {
      user: {
        columns: { id: true, username: true, fullname: true, email: true },
      },
      items: {
        with: {
          product: {
            columns: { id: true, name: true, imageUrl: true },
          },
        },
      },
      statusHistory: {
        orderBy: { createdAt: "asc" },
      },
      reviews: {
        columns: {
          id: true,
          productId: true,
          rating: true,
          comment: true,
        },
      },
      returnRequest: true,
    },
  });

  if (!order) {
    throw new AppError("Pesanan tidak ditemukan", 404);
  }

  if (actor.role !== "admin" && order.userId !== actor.id) {
    throw new AppError("Tidak memiliki izin mengakses pesanan ini", 403);
  }

  return order;
}

export async function listOrders(
  params: {
    userId: string;
    isAdminScope: boolean;
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
    includeArchived?: boolean;
  },
  pagination: PaginationParams
) {
  const sweepScope = params.isAdminScope
    ? undefined
    : { userId: params.userId };
  await Promise.all([
    expireOverdueOrders(sweepScope),
    autoCompleteDeliveredOrders(sweepScope),
  ]);

  const countConditions = [];
  if (!params.isAdminScope) {
    countConditions.push(eq(orders.userId, params.userId));
  } else if (!params.includeArchived) {
    countConditions.push(eq(orders.isArchived, false));
  }
  if (params.status) {
    countConditions.push(eq(orders.status, params.status));
  }
  if (params.paymentStatus) {
    countConditions.push(eq(orders.paymentStatus, params.paymentStatus));
  }

  const queryWhere: Record<string, unknown> = {};
  if (!params.isAdminScope) {
    queryWhere.userId = params.userId;
  } else if (!params.includeArchived) {
    queryWhere.isArchived = false;
  }
  if (params.status) queryWhere.status = params.status;
  if (params.paymentStatus) queryWhere.paymentStatus = params.paymentStatus;

  const [countResult, rows] = await Promise.all([
    db
      .select({ total: count() })
      .from(orders)
      .where(countConditions.length > 0 ? and(...countConditions) : undefined),
    db.query.orders.findMany({
      ...(Object.keys(queryWhere).length > 0 ? { where: queryWhere } : {}),
      orderBy: { createdAt: "desc" },
      limit: pagination.limit,
      offset: pagination.offset,
      with: {
        user: {
          columns: { id: true, username: true, fullname: true, email: true },
        },
        items: {
          with: {
            product: {
              columns: { id: true, name: true, imageUrl: true },
            },
          },
        },
        statusHistory: {
          orderBy: { createdAt: "asc" },
        },
        reviews: {
          columns: {
            id: true,
            productId: true,
            rating: true,
            comment: true,
          },
        },
        returnRequest: true,
      },
    }),
  ]);

  const total = Number(countResult[0]?.total ?? 0);
  return {
    items: rows,
    meta: buildPaginationMeta(total, pagination.page, pagination.limit),
  };
}

export async function createOrder(
  userId: string,
  input: {
    shippingAddress?: string;
    shippingProvince?: string | null;
    shippingService?: ShippingServiceId;
    addressId?: number | null;
    voucherCode?: string | null;
    buyerNote?: string | null;
    paymentMethod: PaymentMethod;
    paymentProofUrl?: string | null;
    cartItemIds?: number[];
    items?: Array<{
      productId: number;
      variantId?: number | null;
      quantity: number;
    }>;
  }
) {
  return db.transaction(async (tx) => {
    await assertUserWhatsAppVerified(userId, tx);

    let resolvedShippingAddress = input.shippingAddress?.trim() ?? "";
    let resolvedProvince = input.shippingProvince?.trim() || null;

    if (input.addressId != null) {
      const savedAddress = await getUserAddressForCheckout(
        tx,
        userId,
        input.addressId
      );
      resolvedShippingAddress = formatSavedAddress(savedAddress);
      resolvedProvince = savedAddress.province;
    }

    if (resolvedShippingAddress.length < 5) {
      throw new AppError("Alamat pengiriman minimal 5 karakter", 400);
    }

    const paymentMethod = input.paymentMethod ?? "cod";
    if (paymentMethod === "cod") {
      const [pendingCod] = await tx
        .select({ total: count() })
        .from(orders)
        .where(
          and(
            eq(orders.userId, userId),
            eq(orders.paymentMethod, "cod"),
            eq(orders.status, "pending")
          )
        );
      if (Number(pendingCod?.total ?? 0) >= 3) {
        throw new AppError(
          "Anda memiliki maksimal 3 pesanan COD yang masih menunggu diproses. Selesaikan atau batalkan pesanan sebelumnya terlebih dahulu.",
          429
        );
      }
    }

    let rawItems = input.items;
    const fromCart = !rawItems || rawItems.length === 0;
    const selectedCartIds =
      input.cartItemIds && input.cartItemIds.length > 0
        ? Array.from(new Set(input.cartItemIds))
        : undefined;

    if (fromCart) {
      const cartRows = await getCartCheckoutItems(tx, userId, selectedCartIds);
      rawItems = cartRows;
    }

    if (!rawItems || rawItems.length === 0) {
      throw new AppError(
        selectedCartIds
          ? "Pilih minimal 1 item di keranjang untuk checkout"
          : "Keranjang masih kosong",
        400
      );
    }

    // Deduplicate by (productId, variantId) before atomic stock reservation
    const qtyByKey = new Map<
      string,
      { productId: number; variantId: number | null; quantity: number }
    >();
    for (const item of rawItems) {
      const variantId = item.variantId ?? null;
      const key = `${item.productId}:${variantId ?? 0}`;
      const existing = qtyByKey.get(key);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        qtyByKey.set(key, {
          productId: item.productId,
          variantId,
          quantity: item.quantity,
        });
      }
    }

    const { subtotal, totalWeightGrams, preparedItems } =
      await reserveOrderItemsStock(tx, Array.from(qtyByKey.values()));

    let appliedVoucherId: number | null = null;
    let appliedVoucherCode: string | null = null;
    let discountAmount = 0;

    if (input.voucherCode && input.voucherCode.trim().length > 0) {
      const claimed = await claimVoucherForOrder(
        tx,
        input.voucherCode,
        subtotal,
        userId
      );
      appliedVoucherId = claimed.voucherId;
      appliedVoucherCode = claimed.voucherCode;
      discountAmount = claimed.discountAmount;
    }

    const [{ shippingFee: fallbackBaseRate, shippingConfig }, paymentExpiryHours] =
      await Promise.all([
        getStoreShippingConfig(tx),
        getStorePaymentExpiryHours(tx),
      ]);

    const shippingQuote = calculateShippingQuote({
      province: resolvedProvince,
      totalWeightGrams,
      subtotal,
      serviceId: input.shippingService ?? "reguler",
      config: shippingConfig,
      fallbackBaseRate,
    });
    const shippingFee = shippingQuote.fee;
    const shippingServiceLabel = `${shippingQuote.serviceName} (${shippingQuote.courierLabel})`;
    const totalAmount = Math.max(0, subtotal - discountAmount) + shippingFee;

    const rawProofUrl =
      paymentMethod === "cod" ? null : input.paymentProofUrl?.trim() || null;
    const proofUrl = rawProofUrl
      ? await assertOwnedUploadUrl(tx, {
          url: rawProofUrl,
          folder: "payments",
          owner: { type: "user", id: userId },
        })
      : null;
    const initialPaymentStatus: PaymentStatus =
      paymentMethod === "cod"
        ? "unpaid"
        : proofUrl
          ? "waiting_verification"
          : "unpaid";
    const paymentExpiresAt =
      paymentMethod === "cod"
        ? null
        : computePaymentExpiryDate(paymentExpiryHours);

    const [newOrder] = await tx
      .insert(orders)
      .values({
        userId,
        voucherId: appliedVoucherId,
        voucherCode: appliedVoucherCode,
        discountAmount,
        status: "pending",
        paymentMethod,
        paymentStatus: initialPaymentStatus,
        paymentProofUrl: proofUrl,
        paymentExpiresAt,
        subtotal,
        shippingFee,
        shippingService: shippingQuote.serviceId,
        shippingServiceLabel,
        shippingZone: shippingQuote.zoneId,
        shippingWeightGrams: shippingQuote.totalWeightGrams,
        totalAmount,
        shippingAddress: resolvedShippingAddress,
        buyerNote: input.buyerNote?.trim() || null,
      })
      .returning();

    await tx.insert(orderItems).values(
      preparedItems.map((item) => ({
        ...item,
        orderId: newOrder.id,
      }))
    );

    const paymentLabel = PAYMENT_METHOD_LABELS[paymentMethod];
    const proofInfo =
      paymentMethod === "cod"
        ? ""
        : proofUrl
          ? " — bukti pembayaran diunggah, menunggu validasi admin"
          : ` — menunggu upload bukti pembayaran (batas bayar ${paymentExpiryHours} jam)`;
    const voucherInfo = appliedVoucherCode
      ? ` (Voucher: ${appliedVoucherCode})`
      : "";

    await tx.insert(orderStatusHistory).values({
      orderId: newOrder.id,
      status: "pending",
      note: `Pesanan dibuat via ${paymentLabel}${voucherInfo}${proofInfo}`,
      actorId: userId,
    });

    await createNotification(tx, {
      audience: "customer",
      userId,
      orderId: newOrder.id,
      title: `Pesanan #${newOrder.id} Berhasil Dibuat`,
      message:
        paymentMethod === "cod"
          ? "Pesanan COD kamu sudah kami terima dan segera diproses."
          : proofUrl
            ? "Bukti pembayaran sudah kami terima dan sedang menunggu validasi admin."
            : `Segera selesaikan pembayaran dalam ${paymentExpiryHours} jam agar pesanan tidak dibatalkan otomatis.`,
      link: "/profile?tab=orders",
    });

    await createNotification(tx, {
      audience: "admin",
      orderId: newOrder.id,
      title: `Pesanan Baru #${newOrder.id}`,
      message: `Pesanan baru via ${paymentLabel}${proofUrl ? " (bukti bayar terunggah)" : ""}.`,
      link: "/admin/orders",
    });

    if (fromCart) {
      await clearUserCart(tx, userId, selectedCartIds);
    }

    return newOrder;
  });
}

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
        throw new AppError(
          "Pembeli belum mengunggah bukti pembayaran",
          400
        );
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
        message: "Pembayaran kamu sudah divalidasi (Lunas). Pesanan segera diproses.",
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
    .select({ id: orders.id, status: orders.status, isArchived: orders.isArchived })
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

export async function canUserAccessPaymentProof(
  userId: string,
  objectKey: string
): Promise<boolean> {
  const cleanKey = objectKey.replace(/^\/+/, "");
  const apiPath = `/api/files/${cleanKey}`;
  const publicBase = process.env.S3_PUBLIC_URL?.trim().replace(/\/+$/, "");
  const possibleUrls = publicBase
    ? [apiPath, `${publicBase}/${cleanKey}`]
    : [apiPath];

  const [match] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.userId, userId),
        inArray(orders.paymentProofUrl, possibleUrls)
      )
    )
    .limit(1);

  return Boolean(match);
}

export async function canUserAccessReturnEvidence(
  userId: string,
  objectKey: string
): Promise<boolean> {
  const cleanKey = objectKey.replace(/^\/+/, "");
  const apiPath = `/api/files/${cleanKey}`;
  const publicBase = process.env.S3_PUBLIC_URL?.trim().replace(/\/+$/, "");
  const possibleUrls = publicBase
    ? [apiPath, `${publicBase}/${cleanKey}`]
    : [apiPath];

  const [match] = await db
    .select({ id: orderReturns.id })
    .from(orderReturns)
    .where(
      and(
        eq(orderReturns.userId, userId),
        inArray(orderReturns.evidenceUrl, possibleUrls)
      )
    )
    .limit(1);

  return Boolean(match);
}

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

const ALLOWED_RETURN_TRANSITIONS: Record<
  OrderReturnStatus,
  OrderReturnStatus[]
> = {
  requested: ["approved", "rejected"],
  approved: ["refunded"],
  rejected: [],
  refunded: [],
};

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
        ? Math.min(order?.totalAmount ?? existing.refundAmount, Math.max(0, refundAmount))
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

// --- Cross-module domain contracts ---

export async function assertVerifiedPurchase(
  tx: DbTransaction,
  userId: string,
  orderId: number,
  productId: number
): Promise<void> {
  const [order] = await tx
    .select({
      id: orders.id,
      userId: orders.userId,
      status: orders.status,
    })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order || order.userId !== userId) {
    throw new AppError("Pesanan tidak ditemukan", 404);
  }

  if (order.status !== "completed") {
    throw new AppError(
      "Ulasan hanya dapat diberikan untuk pesanan yang sudah selesai (completed)",
      400
    );
  }

  const [purchasedItem] = await tx
    .select({ id: orderItems.id })
    .from(orderItems)
    .where(
      and(eq(orderItems.orderId, orderId), eq(orderItems.productId, productId))
    )
    .limit(1);

  if (!purchasedItem) {
    throw new AppError("Produk ini tidak terdapat pada pesanan tersebut", 400);
  }
}

export async function getOrderAnalytics() {
  await Promise.all([expireOverdueOrders(), autoCompleteDeliveredOrders()]);

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const [
    [orderStats],
    [refundStats],
    [pendingReturnStats],
    [pendingStats],
    statusBreakdownRows,
    dailyRevenueRows,
    dailyRefundRows,
    recentOrders,
  ] = await Promise.all([
    db
      .select({
        totalOrders: count(),
        totalRevenue: sum(orders.totalAmount),
      })
      .from(orders)
      .where(ne(orders.status, "cancelled")),
    db
      .select({
        totalRefunded: sum(orderReturns.refundAmount),
        refundCount: count(),
      })
      .from(orderReturns)
      .where(eq(orderReturns.status, "refunded")),
    db
      .select({ total: count() })
      .from(orderReturns)
      .where(inArray(orderReturns.status, ["requested", "approved"])),
    db
      .select({ total: count() })
      .from(orders)
      .where(eq(orders.status, "pending")),
    db
      .select({
        status: orders.status,
        count: count(),
      })
      .from(orders)
      .groupBy(orders.status),
    db
      .select({
        date: sql<string>`to_char(${orders.createdAt}, 'YYYY-MM-DD')`,
        revenue: sum(orders.totalAmount),
        orders: count(),
      })
      .from(orders)
      .where(
        and(gte(orders.createdAt, sevenDaysAgo), ne(orders.status, "cancelled"))
      )
      .groupBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`),
    db
      .select({
        date: sql<string>`to_char(${orderReturns.resolvedAt}, 'YYYY-MM-DD')`,
        refunded: sum(orderReturns.refundAmount),
      })
      .from(orderReturns)
      .where(
        and(
          eq(orderReturns.status, "refunded"),
          isNotNull(orderReturns.resolvedAt),
          gte(orderReturns.resolvedAt, sevenDaysAgo)
        )
      )
      .groupBy(sql`to_char(${orderReturns.resolvedAt}, 'YYYY-MM-DD')`),
    db.query.orders.findMany({
      where: { isArchived: false },
      limit: 6,
      orderBy: { createdAt: "desc" },
      with: {
        user: {
          columns: { username: true, fullname: true },
        },
        items: true,
      },
    }),
  ]);

  const dailyMap = new Map(
    dailyRevenueRows.map((r) => [
      r.date,
      { revenue: Number(r.revenue ?? 0), orders: Number(r.orders ?? 0) },
    ])
  );
  const dailyRefundMap = new Map(
    dailyRefundRows.map((r) => [r.date, Number(r.refunded ?? 0)])
  );

  const revenueByDay: Array<{ date: string; revenue: number; orders: number }> =
    [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const entry = dailyMap.get(iso);
    const refundedOnDay = dailyRefundMap.get(iso) ?? 0;
    revenueByDay.push({
      date: iso,
      revenue: Math.max(0, (entry?.revenue ?? 0) - refundedOnDay),
      orders: entry?.orders ?? 0,
    });
  }

  const totalOrders = Number(orderStats?.totalOrders ?? 0);
  const grossRevenue = Number(orderStats?.totalRevenue ?? 0);
  const refundedTotal = Number(refundStats?.totalRefunded ?? 0);
  const netRevenue = Math.max(0, grossRevenue - refundedTotal);

  return {
    orders: totalOrders,
    grossRevenue,
    refundedTotal,
    refundedCount: Number(refundStats?.refundCount ?? 0),
    pendingReturnsCount: Number(pendingReturnStats?.total ?? 0),
    revenue: netRevenue,
    avgOrderValue: totalOrders > 0 ? Math.round(netRevenue / totalOrders) : 0,
    pendingOrders: Number(pendingStats?.total ?? 0),
    ordersByStatus: statusBreakdownRows.map((r) => ({
      status: r.status,
      count: Number(r.count ?? 0),
    })),
    revenueByDay,
    recentOrders,
  };
}
