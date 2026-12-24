import { and, count, eq } from "drizzle-orm";
import {
  formatSavedAddress,
  getUserAddressForCheckout,
} from "@/src/modules/addresses";
import { assertUserWhatsAppVerified } from "@/src/modules/auth";
import { clearUserCart, getCartCheckoutItems } from "@/src/modules/cart";
import { reserveOrderItemsStock } from "@/src/modules/catalog";
import { assertOwnedUploadUrl } from "@/src/modules/media";
import { createNotification } from "@/src/modules/notifications";
import {
  getStorePaymentExpiryHours,
  getStoreShippingConfig,
} from "@/src/modules/settings";
import { claimVoucherForOrder } from "@/src/modules/vouchers";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import {
  calculateShippingQuote,
  type ShippingServiceId,
} from "@/src/shared/lib/shipping";
import type { PaymentMethod, PaymentStatus } from "../order.contract";
import {
  computePaymentExpiryDate,
  PAYMENT_METHOD_LABELS,
} from "../order.policy";
import { orderItems, orders, orderStatusHistory } from "../schema";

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

    const [
      { shippingFee: fallbackBaseRate, shippingConfig },
      paymentExpiryHours,
    ] = await Promise.all([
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
