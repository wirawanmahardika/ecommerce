import { and, eq, inArray, isNull } from "drizzle-orm";
import {
  getAvailableStockForCart,
  getCatalogSnapshotsForCart,
} from "@/src/modules/catalog";
import { db, type DbTransaction } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { cartItems } from "./schema";

export interface CartItemView {
  id: number;
  productId: number;
  variantId: number | null;
  quantity: number;
  name: string;
  slug: string;
  variantName: string | null;
  variantSku: string | null;
  variantAttributes: Record<string, string> | null;
  price: number;
  stock: number;
  weightGrams: number;
  imageUrl: string | null;
}

export async function listCartItems(userId: string): Promise<CartItemView[]> {
  const rows = await db
    .select({
      id: cartItems.id,
      productId: cartItems.productId,
      variantId: cartItems.variantId,
      quantity: cartItems.quantity,
    })
    .from(cartItems)
    .where(eq(cartItems.userId, userId));

  if (rows.length === 0) return [];

  const productIds = rows.map((r) => r.productId);
  const variantIds = rows
    .map((r) => r.variantId)
    .filter((id): id is number => id != null);

  const { productsById, variantsById } = await getCatalogSnapshotsForCart(
    productIds,
    variantIds
  );

  const items: CartItemView[] = [];
  for (const row of rows) {
    const product = productsById.get(row.productId);
    if (!product || !product.isActive) continue;

    const variant =
      row.variantId != null ? variantsById.get(row.variantId) : undefined;

    items.push({
      id: row.id,
      productId: row.productId,
      variantId: row.variantId,
      quantity: row.quantity,
      name: product.name,
      slug: product.slug,
      variantName: variant?.name ?? null,
      variantSku: variant?.sku ?? null,
      variantAttributes: variant?.attributes ?? null,
      price: row.variantId != null ? (variant?.price ?? product.price) : product.price,
      stock: row.variantId != null ? (variant?.stock ?? 0) : product.stock,
      weightGrams: variant?.weightGrams ?? product.weightGrams ?? 500,
      imageUrl: variant?.imageUrl || product.imageUrl,
    });
  }

  return items;
}

export async function addToCart(
  userId: string,
  input: { productId: number; variantId?: number | null; quantity: number }
) {
  const { productId, quantity } = input;
  const variantId = input.variantId ?? null;

  return db.transaction(async (tx) => {
    const availableStock = await getAvailableStockForCart(
      tx,
      productId,
      variantId,
      true
    );

    const matchCondition =
      variantId != null
        ? and(
            eq(cartItems.userId, userId),
            eq(cartItems.productId, productId),
            eq(cartItems.variantId, variantId)
          )
        : and(
            eq(cartItems.userId, userId),
            eq(cartItems.productId, productId),
            isNull(cartItems.variantId)
          );

    const [existing] = await tx
      .select()
      .from(cartItems)
      .where(matchCondition)
      .limit(1);

    const nextQty = (existing?.quantity ?? 0) + quantity;
    if (nextQty > availableStock) {
      throw new AppError(
        `Jumlah melebihi stok tersedia (tersisa ${availableStock})`,
        400
      );
    }

    if (existing) {
      const [updated] = await tx
        .update(cartItems)
        .set({ quantity: nextQty })
        .where(eq(cartItems.id, existing.id))
        .returning();
      return { item: updated, isNew: false };
    }

    const [created] = await tx
      .insert(cartItems)
      .values({
        userId,
        productId,
        variantId,
        quantity,
      })
      .returning();

    return { item: created, isNew: true };
  });
}

export async function updateCartItem(
  userId: string,
  input: {
    cartItemId?: number;
    productId?: number;
    variantId?: number | null;
    quantity: number;
  }
) {
  const { cartItemId, productId, quantity } = input;
  const variantId = input.variantId ?? null;

  const findCondition =
    cartItemId != null
      ? and(eq(cartItems.id, cartItemId), eq(cartItems.userId, userId))
      : productId != null
        ? variantId != null
          ? and(
              eq(cartItems.userId, userId),
              eq(cartItems.productId, productId),
              eq(cartItems.variantId, variantId)
            )
          : and(
              eq(cartItems.userId, userId),
              eq(cartItems.productId, productId),
              isNull(cartItems.variantId)
            )
        : null;

  if (!findCondition) {
    throw new AppError("Item keranjang tidak valid", 400);
  }

  const [existing] = await db
    .select()
    .from(cartItems)
    .where(findCondition)
    .limit(1);

  if (!existing) {
    if (quantity <= 0) {
      return { deleted: true, item: null };
    }
    throw new AppError("Item keranjang tidak ditemukan", 404);
  }

  if (quantity <= 0) {
    await db.delete(cartItems).where(eq(cartItems.id, existing.id));
    return { deleted: true, item: null };
  }

  const availableStock = await getAvailableStockForCart(
    db,
    existing.productId,
    existing.variantId,
    false
  );

  if (quantity > availableStock) {
    throw new AppError(
      `Jumlah melebihi stok tersedia (tersisa ${availableStock})`,
      400
    );
  }

  const [updated] = await db
    .update(cartItems)
    .set({ quantity })
    .where(eq(cartItems.id, existing.id))
    .returning();

  return { deleted: false, item: updated };
}

export async function removeCartItem(
  userId: string,
  input: { cartItemId?: number; productId?: number; variantId?: number | null }
) {
  if (input.cartItemId != null) {
    await db
      .delete(cartItems)
      .where(
        and(eq(cartItems.id, input.cartItemId), eq(cartItems.userId, userId))
      );
    return;
  }

  if (input.productId != null) {
    const condition =
      input.variantId != null
        ? and(
            eq(cartItems.userId, userId),
            eq(cartItems.productId, input.productId),
            eq(cartItems.variantId, input.variantId)
          )
        : and(
            eq(cartItems.userId, userId),
            eq(cartItems.productId, input.productId)
          );
    await db.delete(cartItems).where(condition);
    return;
  }

  await db.delete(cartItems).where(eq(cartItems.userId, userId));
}

// --- Cross-module domain contracts ---

export async function getCartCheckoutItems(
  tx: DbTransaction,
  userId: string,
  cartItemIds?: number[]
) {
  const condition =
    cartItemIds && cartItemIds.length > 0
      ? and(eq(cartItems.userId, userId), inArray(cartItems.id, cartItemIds))
      : eq(cartItems.userId, userId);

  return tx
    .select({
      id: cartItems.id,
      productId: cartItems.productId,
      variantId: cartItems.variantId,
      quantity: cartItems.quantity,
    })
    .from(cartItems)
    .where(condition);
}

export async function clearUserCart(
  tx: DbTransaction,
  userId: string,
  cartItemIds?: number[]
): Promise<void> {
  const condition =
    cartItemIds && cartItemIds.length > 0
      ? and(eq(cartItems.userId, userId), inArray(cartItems.id, cartItemIds))
      : eq(cartItems.userId, userId);

  await tx.delete(cartItems).where(condition);
}
