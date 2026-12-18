import { and, desc, eq } from "drizzle-orm";
import { getProductsByIdsForWishlist } from "@/src/modules/catalog";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { wishlistItems } from "./schema";

export async function listWishlistProductIds(userId: string): Promise<number[]> {
  const rows = await db
    .select({ productId: wishlistItems.productId })
    .from(wishlistItems)
    .where(eq(wishlistItems.userId, userId))
    .orderBy(desc(wishlistItems.createdAt));

  return rows.map((r) => r.productId);
}

export async function listWishlist(userId: string) {
  const rows = await db
    .select({
      id: wishlistItems.id,
      productId: wishlistItems.productId,
      createdAt: wishlistItems.createdAt,
    })
    .from(wishlistItems)
    .where(eq(wishlistItems.userId, userId))
    .orderBy(desc(wishlistItems.createdAt));

  if (rows.length === 0) return [];

  const products = await getProductsByIdsForWishlist(
    rows.map((r) => r.productId)
  );
  const byId = new Map(products.map((p) => [p.id, p]));

  return rows
    .map((row) => {
      const product = byId.get(row.productId);
      if (!product) return null;
      return {
        wishlistId: row.id,
        savedAt: row.createdAt,
        ...product,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

export async function toggleWishlistItem(
  userId: string,
  productId: number
): Promise<{ wishlisted: boolean; productId: number }> {
  const [existing] = await db
    .select({ id: wishlistItems.id })
    .from(wishlistItems)
    .where(
      and(
        eq(wishlistItems.userId, userId),
        eq(wishlistItems.productId, productId)
      )
    )
    .limit(1);

  if (existing) {
    await db.delete(wishlistItems).where(eq(wishlistItems.id, existing.id));
    return { wishlisted: false, productId };
  }

  const activeProducts = await getProductsByIdsForWishlist([productId]);
  if (activeProducts.length === 0) {
    throw new AppError("Produk tidak ditemukan atau tidak aktif", 404);
  }

  await db
    .insert(wishlistItems)
    .values({ userId, productId })
    .onConflictDoNothing();

  return { wishlisted: true, productId };
}

export async function removeWishlistItem(userId: string, productId: number) {
  await db
    .delete(wishlistItems)
    .where(
      and(
        eq(wishlistItems.userId, userId),
        eq(wishlistItems.productId, productId)
      )
    );
}
