import { and, count, eq, isNull } from "drizzle-orm";
import { db, cartItems, products, productVariants } from "@/src/db";
import { AppError } from "@/src/lib/response";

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
  imageUrl: string | null;
}

export async function listCartItems(userId: string): Promise<CartItemView[]> {
  const rows = await db
    .select({
      id: cartItems.id,
      productId: cartItems.productId,
      variantId: cartItems.variantId,
      quantity: cartItems.quantity,
      productName: products.name,
      productSlug: products.slug,
      productPrice: products.price,
      productStock: products.stock,
      productImageUrl: products.imageUrl,
      variantName: productVariants.name,
      variantSku: productVariants.sku,
      variantAttributes: productVariants.attributes,
      variantPrice: productVariants.price,
      variantStock: productVariants.stock,
      variantImageUrl: productVariants.imageUrl,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .leftJoin(productVariants, eq(cartItems.variantId, productVariants.id))
    .where(eq(cartItems.userId, userId));

  return rows.map((row) => ({
    id: row.id,
    productId: row.productId,
    variantId: row.variantId,
    quantity: row.quantity,
    name: row.productName,
    slug: row.productSlug,
    variantName: row.variantName ?? null,
    variantSku: row.variantSku ?? null,
    variantAttributes: row.variantAttributes ?? null,
    price: row.variantId != null ? (row.variantPrice ?? row.productPrice) : row.productPrice,
    stock: row.variantId != null ? (row.variantStock ?? 0) : row.productStock,
    imageUrl: row.variantImageUrl || row.productImageUrl,
  }));
}

export async function addToCart(
  userId: string,
  input: { productId: number; variantId?: number | null; quantity: number }
) {
  const { productId, quantity } = input;
  const variantId = input.variantId ?? null;

  return db.transaction(async (tx) => {
    const [product] = await tx
      .select()
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);

    if (!product) {
      throw new AppError("Produk tidak ditemukan", 404);
    }

    let availableStock = product.stock;

    if (variantId != null) {
      const [variant] = await tx
        .select()
        .from(productVariants)
        .where(
          and(
            eq(productVariants.id, variantId),
            eq(productVariants.productId, productId)
          )
        )
        .limit(1);

      if (!variant) {
        throw new AppError("Varian produk tidak ditemukan", 404);
      }
      availableStock = variant.stock;
    } else {
      const [variantCountRow] = await tx
        .select({ total: count() })
        .from(productVariants)
        .where(eq(productVariants.productId, productId));

      if (Number(variantCountRow?.total ?? 0) > 0) {
        throw new AppError("Silakan pilih varian produk terlebih dahulu", 400);
      }
    }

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

  let availableStock = 0;
  if (existing.variantId != null) {
    const [variant] = await db
      .select({ stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.id, existing.variantId))
      .limit(1);

    if (!variant) {
      throw new AppError("Varian produk tidak ditemukan", 404);
    }
    availableStock = variant.stock;
  } else {
    const [product] = await db
      .select({ stock: products.stock })
      .from(products)
      .where(eq(products.id, existing.productId))
      .limit(1);

    if (!product) {
      throw new AppError("Produk tidak ditemukan", 404);
    }
    availableStock = product.stock;
  }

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
