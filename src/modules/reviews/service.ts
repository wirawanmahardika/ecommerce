import { and, avg, count, desc, eq } from "drizzle-orm";
import { getUserPublicProfilesMap } from "@/src/modules/auth";
import { updateProductRating } from "@/src/modules/catalog";
import { assertVerifiedPurchase } from "@/src/modules/orders";
import { db } from "@/src/shared/db";
import {
  buildPaginationMeta,
  PaginationParams,
} from "@/src/shared/lib/response";
import { productReviews } from "./schema";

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
        userId: productReviews.userId,
        rating: productReviews.rating,
        comment: productReviews.comment,
        createdAt: productReviews.createdAt,
        updatedAt: productReviews.updatedAt,
      })
      .from(productReviews)
      .where(eq(productReviews.productId, productId))
      .orderBy(desc(productReviews.createdAt))
      .limit(pagination.limit)
      .offset(pagination.offset),
  ]);

  const userProfiles = await getUserPublicProfilesMap(rows.map((r) => r.userId));

  const items = rows.map((row) => {
    const profile = userProfiles.get(row.userId);
    return {
      id: row.id,
      productId: row.productId,
      orderId: row.orderId,
      rating: row.rating,
      comment: row.comment,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      reviewerName: profile?.fullname ?? "Pengguna",
      reviewerUsername: profile?.username ?? "user",
    };
  });

  const total = Number(countResult[0]?.total ?? 0);
  return {
    items,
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
    await assertVerifiedPurchase(tx, userId, input.orderId, input.productId);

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
    await updateProductRating(tx, input.productId, avgRating);

    return {
      review: savedReview,
      isNew: !existing,
      productRating: avgRating,
    };
  });
}
