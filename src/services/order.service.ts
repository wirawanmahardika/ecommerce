import { and, count, eq, gte, sql } from "drizzle-orm";
import {
  db,
  cartItems,
  orderItems,
  orders,
  products,
  wallets,
  walletTransactions,
} from "@/src/db";
import type { SessionUser } from "@/src/lib/auth";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/lib/response";

export type OrderStatus = (typeof orders.$inferSelect)["status"];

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
  params: { userId: string; isAdminScope: boolean; status?: OrderStatus },
  pagination: PaginationParams
) {
  const countConditions = [];
  if (!params.isAdminScope) {
    countConditions.push(eq(orders.userId, params.userId));
  }
  if (params.status) {
    countConditions.push(eq(orders.status, params.status));
  }

  const queryWhere: Record<string, unknown> = {};
  if (!params.isAdminScope) queryWhere.userId = params.userId;
  if (params.status) queryWhere.status = params.status;

  const [countResult, rows] = await Promise.all([
    db
      .select({ total: count() })
      .from(orders)
      .where(countConditions.length > 0 ? and(...countConditions) : undefined),
    db.query.orders.findMany({
      where: Object.keys(queryWhere).length > 0 ? queryWhere : undefined,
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
    shippingAddress: string;
    items?: Array<{ productId: number; quantity: number }>;
  }
) {
  return db.transaction(async (tx) => {
    let rawItems = input.items;
    const fromCart = !rawItems || rawItems.length === 0;

    if (fromCart) {
      rawItems = await tx
        .select({
          productId: cartItems.productId,
          quantity: cartItems.quantity,
        })
        .from(cartItems)
        .where(eq(cartItems.userId, userId));
    }

    if (!rawItems || rawItems.length === 0) {
      throw new AppError("Keranjang masih kosong", 400);
    }

    // Deduplicate productIds and sort ascending to prevent deadlocks under concurrency
    const qtyByProduct = new Map<number, number>();
    for (const item of rawItems) {
      qtyByProduct.set(
        item.productId,
        (qtyByProduct.get(item.productId) ?? 0) + item.quantity
      );
    }
    const requestedItems = Array.from(qtyByProduct.entries())
      .sort(([a], [b]) => a - b)
      .map(([productId, quantity]) => ({ productId, quantity }));

    let subtotal = 0;
    const preparedItems: Array<{
      productId: number;
      productName: string;
      productImageUrl: string | null;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
    }> = [];

    for (const reqItem of requestedItems) {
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
        productName: updatedProduct.name,
        productImageUrl: updatedProduct.imageUrl,
        quantity: reqItem.quantity,
        unitPrice: updatedProduct.price,
        totalPrice,
      });
    }

    const totalAmount = subtotal + SHIPPING_FEE;

    // Atomic conditional balance deduction prevents double-spending under concurrency
    const [updatedWallet] = await tx
      .update(wallets)
      .set({
        balance: sql`${wallets.balance} - ${totalAmount}`,
        updatedAt: new Date(),
      })
      .where(and(eq(wallets.userId, userId), gte(wallets.balance, totalAmount)))
      .returning();

    if (!updatedWallet) {
      throw new AppError("Saldo wallet tidak mencukupi", 402);
    }

    const [newOrder] = await tx
      .insert(orders)
      .values({
        userId,
        status: "pending",
        subtotal,
        shippingFee: SHIPPING_FEE,
        totalAmount,
        shippingAddress: input.shippingAddress,
      })
      .returning();

    await tx.insert(orderItems).values(
      preparedItems.map((item) => ({
        ...item,
        orderId: newOrder.id,
      }))
    );

    await tx.insert(walletTransactions).values({
      walletId: updatedWallet.id,
      userId,
      orderId: newOrder.id,
      type: "payment",
      amount: totalAmount,
      balanceBefore: updatedWallet.balance + totalAmount,
      balanceAfter: updatedWallet.balance,
      description: `Pembayaran pesanan #${newOrder.id}`,
    });

    if (fromCart) {
      await tx.delete(cartItems).where(eq(cartItems.userId, userId));
    }

    return newOrder;
  });
}

export async function updateOrderStatus(params: {
  orderId: number;
  nextStatus: OrderStatus;
  actor: SessionUser;
}) {
  const { orderId, nextStatus, actor } = params;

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

    // Conditional update ensures concurrent requests cannot double-cancel or double-refund
    const [transitioned] = await tx
      .update(orders)
      .set({ status: nextStatus, updatedAt: new Date() })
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
          quantity: orderItems.quantity,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      items.sort((a, b) => a.productId - b.productId);

      for (const item of items) {
        await tx
          .update(products)
          .set({
            stock: sql`${products.stock} + ${item.quantity}`,
            updatedAt: new Date(),
          })
          .where(eq(products.id, item.productId));
      }

      const [refundedWallet] = await tx
        .update(wallets)
        .set({
          balance: sql`${wallets.balance} + ${transitioned.totalAmount}`,
          updatedAt: new Date(),
        })
        .where(eq(wallets.userId, transitioned.userId))
        .returning();

      if (!refundedWallet) {
        throw new AppError("Wallet pengguna tidak ditemukan untuk refund", 500);
      }

      await tx.insert(walletTransactions).values({
        walletId: refundedWallet.id,
        userId: transitioned.userId,
        orderId: transitioned.id,
        type: "refund",
        amount: transitioned.totalAmount,
        balanceBefore: refundedWallet.balance - transitioned.totalAmount,
        balanceAfter: refundedWallet.balance,
        description: `Refund pembatalan pesanan #${transitioned.id}`,
      });
    }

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
