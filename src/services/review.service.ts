import { and, avg, count, desc, eq } from "drizzle-orm";
import {
  db,
  orderItems,
  orders,
  productReviews,
  products,
  users,
} from "@/src/db";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/lib/response";

export async function listProductReviews(
  productId: number,
  pagination: PaginationParams
) {
  const [countResult, rows] = await Promise.all([
    db
      .select({ total: count() })
      .from(productReviews)
      .where(eq(productReviews.productId, productId)),
    db
      .select({
        id: productReviews.id,
        productId: productReviews.productId,
        orderId: productReviews.orderId,
        rating: productReviews.rating,
        comment: productReviews.comment,
        createdAt: productReviews.createdAt,
        updatedAt: productReviews.updatedAt,
        reviewerName: users.fullname,
        reviewerUsername: users.username,
      })
      .from(productReviews)
      .innerJoin(users, eq(productReviews.userId, users.id))
      .where(eq(productReviews.productId, productId))
      .orderBy(desc(productReviews.createdAt))
      .limit(pagination.limit)
      .offset(pagination.offset),
  ]);

  const total = Number(countResult[0]?.total ?? 0);
  return {
    items: rows,
    meta: buildPaginationMeta(total, pagination.page, pagination.limit),
  };
}

export async function upsertVerifiedReview(
  userId: string,
  input: {
    orderId: number;
    productId: number;
    rating: number;
    comment?: string | null;
  }
) {
  return db.transaction(async (tx) => {
    const [order] = await tx
      .select({
        id: orders.id,
        userId: orders.userId,
        status: orders.status,
      })
      .from(orders)
      .where(eq(orders.id, input.orderId))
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
        and(
          eq(orderItems.orderId, input.orderId),
          eq(orderItems.productId, input.productId)
        )
      )
      .limit(1);

    if (!purchasedItem) {
      throw new AppError("Produk ini tidak terdapat pada pesanan tersebut", 400);
    }

    const [existing] = await tx
      .select({ id: productReviews.id })
      .from(productReviews)
      .where(
        and(
          eq(productReviews.orderId, input.orderId),
          eq(productReviews.productId, input.productId),
          eq(productReviews.userId, userId)
        )
      )
      .limit(1);

    const cleanComment = input.comment?.trim() || null;
    let savedReview;

    if (existing) {
      const [updated] = await tx
        .update(productReviews)
        .set({
          rating: input.rating,
          comment: cleanComment,
          updatedAt: new Date(),
        })
        .where(eq(productReviews.id, existing.id))
        .returning();
      savedReview = updated;
    } else {
      const [created] = await tx
        .insert(productReviews)
        .values({
          orderId: input.orderId,
          productId: input.productId,
          userId,
          rating: input.rating,
          comment: cleanComment,
        })
        .returning();
      savedReview = created;
    }

    const [agg] = await tx
      .select({ average: avg(productReviews.rating) })
      .from(productReviews)
      .where(eq(productReviews.productId, input.productId));

    const avgRating = agg?.average ? Number(agg.average).toFixed(1) : "5.0";

    await tx
      .update(products)
      .set({
        rating: avgRating,
        updatedAt: new Date(),
      })
      .where(eq(products.id, input.productId));

    return {
      review: savedReview,
      isNew: !existing,
      productRating: avgRating,
    };
  });
}
