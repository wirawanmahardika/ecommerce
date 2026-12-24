import {
  and,
  count,
  eq,
  gte,
  inArray,
  isNotNull,
  ne,
  sql,
  sum,
} from "drizzle-orm";
import type { SessionUser } from "@/src/modules/auth";
import { db, type DbTransaction } from "@/src/shared/db";
import {
  AppError,
  buildPaginationMeta,
  type PaginationParams,
} from "@/src/shared/lib/response";
import type { OrderStatus, PaymentStatus } from "../order.contract";
import { orderItems, orderReturns, orders } from "../schema";
import {
  autoCompleteDeliveredOrders,
  expireOverdueOrders,
} from "./order-maintenance.service";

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
