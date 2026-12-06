import { and, count, eq, gte, isNull, lt, or, sql } from "drizzle-orm";
import {
  db,
  cartItems,
  orderItems,
  orders,
  orderStatusHistory,
  products,
  productVariants,
  userAddresses,
  vouchers,
} from "@/src/db";
import type { SessionUser } from "@/src/lib/auth";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/lib/response";
import { cleanupReplacedS3Urls } from "@/src/lib/s3";
import { formatSavedAddress } from "./address.service";
import {
  assertVoucherEligible,
  calculateVoucherDiscount,
} from "./voucher.service";

export type OrderStatus = (typeof orders.$inferSelect)["status"];
export type PaymentMethod = (typeof orders.$inferSelect)["paymentMethod"];
export type PaymentStatus = (typeof orders.$inferSelect)["paymentStatus"];

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: "COD (Bayar di Tempat)",
  transfer: "Transfer Bank",
  qris: "QRIS",
};

const SHIPPING_FEE = 15000;

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["completed"],
  completed: [],
  cancelled: [],
};

export async function listOrders(
  params: {
    userId: string;
    isAdminScope: boolean;
    status?: OrderStatus;
    paymentStatus?: PaymentStatus;
  },
  pagination: PaginationParams
) {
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
      const [savedAddress] = await tx
        .select()
        .from(userAddresses)
        .where(
          and(
            eq(userAddresses.id, input.addressId),
            eq(userAddresses.userId, userId)
          )
        )
        .limit(1);

      if (!savedAddress) {
        throw new AppError("Alamat tersimpan tidak ditemukan", 404);
      }
      resolvedShippingAddress = formatSavedAddress(savedAddress);
    }

    if (resolvedShippingAddress.length < 5) {
      throw new AppError("Alamat pengiriman minimal 5 karakter", 400);
    }

    let rawItems = input.items;
    const fromCart = !rawItems || rawItems.length === 0;

    if (fromCart) {
      rawItems = await tx
        .select({
          productId: cartItems.productId,
          variantId: cartItems.variantId,
          quantity: cartItems.quantity,
        })
        .from(cartItems)
        .where(eq(cartItems.userId, userId));
    }

    if (!rawItems || rawItems.length === 0) {
      throw new AppError("Keranjang masih kosong", 400);
    }

    // Deduplicate by (productId, variantId) and sort ascending to prevent deadlocks under concurrency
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

    const requestedItems = Array.from(qtyByKey.values()).sort((a, b) => {
      if (a.productId !== b.productId) return a.productId - b.productId;
      return (a.variantId ?? 0) - (b.variantId ?? 0);
    });

    let subtotal = 0;
    const preparedItems: Array<{
      productId: number;
      variantId: number | null;
      productName: string;
      productImageUrl: string | null;
      variantName: string | null;
      variantSku: string | null;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }> = [];

    for (const reqItem of requestedItems) {
      if (reqItem.variantId != null) {
        const [parentProduct] = await tx
          .select({
            id: products.id,
            name: products.name,
            imageUrl: products.imageUrl,
          })
          .from(products)
          .where(eq(products.id, reqItem.productId))
          .limit(1);

        if (!parentProduct) {
          throw new AppError("Produk tidak ditemukan", 404);
        }

        // Atomic conditional variant stock deduction prevents overselling under concurrency
        const [updatedVariant] = await tx
          .update(productVariants)
          .set({
            stock: sql`${productVariants.stock} - ${reqItem.quantity}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(productVariants.id, reqItem.variantId),
              eq(productVariants.productId, reqItem.productId),
              gte(productVariants.stock, reqItem.quantity)
            )
          )
          .returning();

        if (!updatedVariant) {
          const [existingVariant] = await tx
            .select({
              name: productVariants.name,
              stock: productVariants.stock,
            })
            .from(productVariants)
            .where(
              and(
                eq(productVariants.id, reqItem.variantId),
                eq(productVariants.productId, reqItem.productId)
              )
            )
            .limit(1);

          if (!existingVariant) {
            throw new AppError("Varian produk tidak ditemukan", 404);
          }
          throw new AppError(
            `Stok ${parentProduct.name} (${existingVariant.name}) tidak mencukupi (tersisa ${existingVariant.stock})`,
            400
          );
        }

        const totalPrice = updatedVariant.price * reqItem.quantity;
        subtotal += totalPrice;

        preparedItems.push({
          productId: parentProduct.id,
          variantId: updatedVariant.id,
          productName: parentProduct.name,
          productImageUrl: updatedVariant.imageUrl || parentProduct.imageUrl,
          variantName: updatedVariant.name,
          variantSku: updatedVariant.sku,
          quantity: reqItem.quantity,
          unitPrice: updatedVariant.price,
          totalPrice,
        });
      } else {
        const [variantCountRow] = await tx
          .select({ total: count() })
          .from(productVariants)
          .where(eq(productVariants.productId, reqItem.productId));

        if (Number(variantCountRow?.total ?? 0) > 0) {
          throw new AppError(
            "Silakan pilih varian produk terlebih dahulu sebelum checkout",
            400
          );
        }

        // Atomic conditional stock deduction prevents overselling under concurrent requests
        const [updatedProduct] = await tx
          .update(products)
          .set({
            stock: sql`${products.stock} - ${reqItem.quantity}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(products.id, reqItem.productId),
              gte(products.stock, reqItem.quantity)
            )
          )
          .returning();

        if (!updatedProduct) {
          const [existing] = await tx
            .select({ name: products.name, stock: products.stock })
            .from(products)
            .where(eq(products.id, reqItem.productId))
            .limit(1);

          if (!existing) {
            throw new AppError("Produk tidak ditemukan", 404);
          }
          throw new AppError(
            `Stok ${existing.name} tidak mencukupi (tersisa ${existing.stock})`,
            400
          );
        }

        const totalPrice = updatedProduct.price * reqItem.quantity;
        subtotal += totalPrice;

        preparedItems.push({
          productId: updatedProduct.id,
          variantId: null,
          productName: updatedProduct.name,
          productImageUrl: updatedProduct.imageUrl,
          variantName: null,
          variantSku: null,
          quantity: reqItem.quantity,
          unitPrice: updatedProduct.price,
          totalPrice,
        });
      }
    }

    let appliedVoucherId: number | null = null;
    let appliedVoucherCode: string | null = null;
    let discountAmount = 0;

    if (input.voucherCode && input.voucherCode.trim().length > 0) {
      const normalizedCode = input.voucherCode.trim().toUpperCase();
      const [voucher] = await tx
        .select()
        .from(vouchers)
        .where(eq(vouchers.code, normalizedCode))
        .limit(1);

      if (!voucher) {
        throw new AppError("Kode voucher tidak ditemukan", 404);
      }

      assertVoucherEligible(voucher, subtotal);

      // Atomic quota claim prevents overshooting usageLimit under concurrency
      const [claimedVoucher] = await tx
        .update(vouchers)
        .set({
          usedCount: sql`${vouchers.usedCount} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(vouchers.id, voucher.id),
            eq(vouchers.isActive, true),
            or(
              isNull(vouchers.usageLimit),
              lt(vouchers.usedCount, vouchers.usageLimit)
            )
          )
        )
        .returning();

      if (!claimedVoucher) {
        throw new AppError("Kuota penggunaan voucher sudah habis", 409);
      }

      appliedVoucherId = claimedVoucher.id;
      appliedVoucherCode = claimedVoucher.code;
      discountAmount = calculateVoucherDiscount(claimedVoucher, subtotal);
    }

    const totalAmount = Math.max(0, subtotal - discountAmount) + SHIPPING_FEE;

    const paymentMethod = input.paymentMethod ?? "cod";
    const proofUrl =
      paymentMethod === "cod" ? null : input.paymentProofUrl?.trim() || null;
    const initialPaymentStatus: PaymentStatus =
      paymentMethod === "cod"
        ? "unpaid"
        : proofUrl
          ? "waiting_verification"
          : "unpaid";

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
        subtotal,
        shippingFee: SHIPPING_FEE,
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
          : " — menunggu upload bukti pembayaran";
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
      await tx.delete(cartItems).where(eq(cartItems.userId, userId));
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

    const [saved] = await tx
      .update(orders)
      .set({
        paymentStatus: "rejected",
        paymentVerifiedAt: null,
        paymentNote: rejectReason,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId))
      .returning();

    await tx.insert(orderStatusHistory).values({
      orderId: saved.id,
      status: saved.status,
      note: `Bukti pembayaran ditolak oleh admin: ${rejectReason}`,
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

    // Conditional update ensures concurrent requests cannot double-cancel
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

      items.sort((a, b) => {
        if (a.productId !== b.productId) return a.productId - b.productId;
        return (a.variantId ?? 0) - (b.variantId ?? 0);
      });

      for (const item of items) {
        if (item.variantId != null) {
          await tx
            .update(productVariants)
            .set({
              stock: sql`${productVariants.stock} + ${item.quantity}`,
              updatedAt: new Date(),
            })
            .where(eq(productVariants.id, item.variantId));
        } else {
          await tx
            .update(products)
            .set({
              stock: sql`${products.stock} + ${item.quantity}`,
              updatedAt: new Date(),
            })
            .where(eq(products.id, item.productId));
        }
      }

      if (transitioned.voucherId != null) {
        await tx
          .update(vouchers)
          .set({
            usedCount: sql`GREATEST(${vouchers.usedCount} - 1, 0)`,
            updatedAt: new Date(),
          })
          .where(eq(vouchers.id, transitioned.voucherId));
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
