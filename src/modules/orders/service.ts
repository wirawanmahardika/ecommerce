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
import type { SessionUser } from "@/src/modules/auth";
import { clearUserCart, getCartCheckoutItems } from "@/src/modules/cart";
import {
  reserveOrderItemsStock,
  restoreOrderItemsStock,
} from "@/src/modules/catalog";
import {
  claimVoucherForOrder,
  releaseVoucherQuota,
} from "@/src/modules/vouchers";
import {
  getStorePaymentExpiryHours,
  getStoreShippingFee,
} from "@/src/modules/settings";
import { db, type DbTransaction } from "@/src/shared/db";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls } from "@/src/shared/lib/s3";
import { orderItems, orders, orderStatusHistory } from "./schema";

export type OrderStatus = (typeof orders.$inferSelect)["status"];
export type PaymentMethod = (typeof orders.$inferSelect)["paymentMethod"];
export type PaymentStatus = (typeof orders.$inferSelect)["paymentStatus"];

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
          voucherId: orders.voucherId,
        });

      if (!transitioned) {
        continue;
      }

      const items = await tx
        .select({
          productId: orderItems.productId,
          variantId: orderItems.variantId,
          quantity: orderItems.quantity,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, transitioned.id));

      await restoreOrderItemsStock(tx, items);

      if (transitioned.voucherId != null) {
        await releaseVoucherQuota(tx, transitioned.voucherId);
      }

      await tx.insert(orderStatusHistory).values({
        orderId: transitioned.id,
        status: "cancelled",
        note: "Pesanan dibatalkan otomatis karena melewati batas waktu pembayaran; stok produk dikembalikan otomatis",
        actorName: "Sistem",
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

export async function listOrders(
  params: {
    userId: string;
    isAdminScope: boolean;
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
  },
  pagination: PaginationParams
) {
  await expireOverdueOrders(
    params.isAdminScope ? undefined : { userId: params.userId }
  );
  const countConditions = [];
  if (!params.isAdminScope) {
    countConditions.push(eq(orders.userId, params.userId));
  }
  if (params.status) {
    countConditions.push(eq(orders.status, params.status));
  }
  if (params.paymentStatus) {
    countConditions.push(eq(orders.paymentStatus, params.paymentStatus));
  }

  const queryWhere: Record<string, unknown> = {};
  if (!params.isAdminScope) queryWhere.userId = params.userId;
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
    addressId?: number | null;
    voucherCode?: string | null;
    paymentMethod: PaymentMethod;
    paymentProofUrl?: string | null;
    items?: Array<{
      productId: number;
      variantId?: number | null;
      quantity: number;
    }>;
  }
) {
  return db.transaction(async (tx) => {
    let resolvedShippingAddress = input.shippingAddress?.trim() ?? "";

    if (input.addressId != null) {
      const savedAddress = await getUserAddressForCheckout(
        tx,
        userId,
        input.addressId
      );
      resolvedShippingAddress = formatSavedAddress(savedAddress);
    }

    if (resolvedShippingAddress.length < 5) {
      throw new AppError("Alamat pengiriman minimal 5 karakter", 400);
    }

    let rawItems = input.items;
    const fromCart = !rawItems || rawItems.length === 0;

    if (fromCart) {
      rawItems = await getCartCheckoutItems(tx, userId);
    }

    if (!rawItems || rawItems.length === 0) {
      throw new AppError("Keranjang masih kosong", 400);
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

    const { subtotal, preparedItems } = await reserveOrderItemsStock(
      tx,
      Array.from(qtyByKey.values())
    );

    let appliedVoucherId: number | null = null;
    let appliedVoucherCode: string | null = null;
    let discountAmount = 0;

    if (input.voucherCode && input.voucherCode.trim().length > 0) {
      const claimed = await claimVoucherForOrder(
        tx,
        input.voucherCode,
        subtotal
      );
      appliedVoucherId = claimed.voucherId;
      appliedVoucherCode = claimed.voucherCode;
      discountAmount = claimed.discountAmount;
    }

    const [shippingFee, paymentExpiryHours] = await Promise.all([
      getStoreShippingFee(tx),
      getStorePaymentExpiryHours(tx),
    ]);
    const totalAmount = Math.max(0, subtotal - discountAmount) + shippingFee;

    const paymentMethod = input.paymentMethod ?? "cod";
    const proofUrl =
      paymentMethod === "cod" ? null : input.paymentProofUrl?.trim() || null;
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
        totalAmount,
        shippingAddress: resolvedShippingAddress,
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

    if (fromCart) {
      await clearUserCart(tx, userId);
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

    const [saved] = await tx
      .update(orders)
      .set({
        paymentProofUrl: paymentProofUrl.trim(),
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

    // Non-admin users can only mark their own delivered order as completed
    if (actor.role !== "admin") {
      if (
        existing.userId !== actor.id ||
        nextStatus !== "completed" ||
        existing.status !== "delivered"
      ) {
        throw new AppError(
          "Tidak memiliki izin mengubah status pesanan ini",
          403
        );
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

    const updatePayload: {
      status: OrderStatus;
      updatedAt: Date;
      courier?: string | null;
      trackingNumber?: string | null;
      paymentStatus?: PaymentStatus;
      paymentVerifiedAt?: Date;
    } = {
      status: nextStatus,
      updatedAt: new Date(),
    };

    if (nextStatus === "shipped") {
      if (courier !== undefined) {
        updatePayload.courier = courier?.trim() || null;
      }
      if (trackingNumber !== undefined) {
        updatePayload.trackingNumber = trackingNumber?.trim() || null;
      }
    }

    if (nextStatus === "completed" && existing.paymentMethod === "cod") {
      updatePayload.paymentStatus = "paid";
      updatePayload.paymentVerifiedAt = new Date();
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
          quantity: orderItems.quantity,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      await restoreOrderItemsStock(tx, items);

      if (transitioned.voucherId != null) {
        await releaseVoucherQuota(tx, transitioned.voucherId);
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
      cancelled: "Pesanan dibatalkan; stok produk dikembalikan otomatis",
    };

    await tx.insert(orderStatusHistory).values({
      orderId: transitioned.id,
      status: nextStatus,
      note: statusNotes[nextStatus],
      actorId: actor.id,
      actorName: actor.username,
    });

    return transitioned;
  });
}

export async function deleteOrder(orderId: number) {
  const [deleted] = await db
    .delete(orders)
    .where(eq(orders.id, orderId))
    .returning();

  if (!deleted) {
    throw new AppError("Pesanan tidak ditemukan", 404);
  }
  return deleted;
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
  await expireOverdueOrders();

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

  const [
    [orderStats],
    [pendingStats],
    statusBreakdownRows,
    dailyRevenueRows,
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
      .where(gte(orders.createdAt, sevenDaysAgo))
      .groupBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`),
    db.query.orders.findMany({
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
  const revenueByDay: Array<{ date: string; revenue: number; orders: number }> =
    [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(sevenDaysAgo.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const entry = dailyMap.get(iso);
    revenueByDay.push({
      date: iso,
      revenue: entry?.revenue ?? 0,
      orders: entry?.orders ?? 0,
    });
  }

  const totalOrders = Number(orderStats?.totalOrders ?? 0);
  const totalRevenue = Number(orderStats?.totalRevenue ?? 0);

  return {
    orders: totalOrders,
    revenue: totalRevenue,
    avgOrderValue: totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0,
    pendingOrders: Number(pendingStats?.total ?? 0),
    ordersByStatus: statusBreakdownRows.map((r) => ({
      status: r.status,
      count: Number(r.count ?? 0),
    })),
    revenueByDay,
    recentOrders,
  };
}
