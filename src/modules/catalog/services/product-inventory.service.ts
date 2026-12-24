import { and, count, eq, gte, inArray, sql } from "drizzle-orm";
import { db, type DbExecutor, type DbTransaction } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import type { ReservedOrderItem } from "../catalog.contract";
import { products, productVariants } from "../schema";

export async function getAvailableStockForCart(
  executor: DbExecutor,
  productId: number,
  variantId: number | null,
  requireVariantCheck = false
): Promise<number> {
  const [product] = await executor
    .select({ stock: products.stock, isActive: products.isActive })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!product) {
    throw new AppError("Produk tidak ditemukan", 404);
  }

  if (!product.isActive) {
    throw new AppError("Produk ini sedang tidak aktif atau diarsipkan", 400);
  }

  if (variantId != null) {
    const [variant] = await executor
      .select({ stock: productVariants.stock })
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
    return variant.stock;
  }

  if (requireVariantCheck) {
    const [variantCountRow] = await executor
      .select({ total: count() })
      .from(productVariants)
      .where(eq(productVariants.productId, productId));

    if (Number(variantCountRow?.total ?? 0) > 0) {
      throw new AppError("Silakan pilih varian produk terlebih dahulu", 400);
    }
  }

  return product.stock;
}

export async function getCatalogSnapshotsForCart(
  productIds: number[],
  variantIds: number[]
) {
  const uniqueProductIds = Array.from(new Set(productIds));
  const uniqueVariantIds = Array.from(new Set(variantIds));

  const [productRows, variantRows] = await Promise.all([
    uniqueProductIds.length > 0
      ? db
          .select({
            id: products.id,
            name: products.name,
            slug: products.slug,
            price: products.price,
            stock: products.stock,
            weightGrams: products.weightGrams,
            imageUrl: products.imageUrl,
            isActive: products.isActive,
          })
          .from(products)
          .where(inArray(products.id, uniqueProductIds))
      : Promise.resolve([]),
    uniqueVariantIds.length > 0
      ? db
          .select({
            id: productVariants.id,
            name: productVariants.name,
            sku: productVariants.sku,
            attributes: productVariants.attributes,
            price: productVariants.price,
            stock: productVariants.stock,
            weightGrams: productVariants.weightGrams,
            imageUrl: productVariants.imageUrl,
          })
          .from(productVariants)
          .where(inArray(productVariants.id, uniqueVariantIds))
      : Promise.resolve([]),
  ]);

  return {
    productsById: new Map(productRows.map((p) => [p.id, p])),
    variantsById: new Map(variantRows.map((v) => [v.id, v])),
  };
}

export async function reserveOrderItemsStock(
  tx: DbTransaction,
  requestedItems: Array<{
    productId: number;
    variantId: number | null;
    quantity: number;
  }>
): Promise<{
  subtotal: number;
  totalWeightGrams: number;
  preparedItems: ReservedOrderItem[];
}> {
  const sortedItems = [...requestedItems].sort((a, b) => {
    if (a.productId !== b.productId) return a.productId - b.productId;
    return (a.variantId ?? 0) - (b.variantId ?? 0);
  });

  let subtotal = 0;
  let totalWeightGrams = 0;
  const preparedItems: ReservedOrderItem[] = [];

  for (const reqItem of sortedItems) {
    if (reqItem.variantId != null) {
      const [parentProduct] = await tx
        .select({
          id: products.id,
          name: products.name,
          imageUrl: products.imageUrl,
          weightGrams: products.weightGrams,
          isActive: products.isActive,
        })
        .from(products)
        .where(eq(products.id, reqItem.productId))
        .limit(1);

      if (!parentProduct) {
        throw new AppError("Produk tidak ditemukan", 404);
      }
      if (!parentProduct.isActive) {
        throw new AppError(
          `Produk "${parentProduct.name}" sedang tidak aktif atau diarsipkan`,
          400
        );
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

      // Keep aggregate parent product stock synchronized with variant stock
      await tx
        .update(products)
        .set({
          stock: sql`GREATEST(${products.stock} - ${reqItem.quantity}, 0)`,
          updatedAt: new Date(),
        })
        .where(eq(products.id, parentProduct.id));

      const totalPrice = updatedVariant.price * reqItem.quantity;
      subtotal += totalPrice;
      const effectiveWeightGrams =
        updatedVariant.weightGrams ?? parentProduct.weightGrams ?? 500;
      totalWeightGrams += effectiveWeightGrams * reqItem.quantity;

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
            eq(products.isActive, true),
            gte(products.stock, reqItem.quantity)
          )
        )
        .returning();

      if (!updatedProduct) {
        const [existing] = await tx
          .select({
            name: products.name,
            stock: products.stock,
            isActive: products.isActive,
          })
          .from(products)
          .where(eq(products.id, reqItem.productId))
          .limit(1);

        if (!existing) {
          throw new AppError("Produk tidak ditemukan", 404);
        }
        if (!existing.isActive) {
          throw new AppError(
            `Produk "${existing.name}" sedang tidak aktif atau diarsipkan`,
            400
          );
        }
        throw new AppError(
          `Stok ${existing.name} tidak mencukupi (tersisa ${existing.stock})`,
          400
        );
      }

      const totalPrice = updatedProduct.price * reqItem.quantity;
      subtotal += totalPrice;
      totalWeightGrams += (updatedProduct.weightGrams ?? 500) * reqItem.quantity;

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

  return { subtotal, totalWeightGrams, preparedItems };
}

export async function restoreOrderItemsStock(
  tx: DbTransaction,
  items: Array<{
    productId: number;
    variantId: number | null;
    variantSku?: string | null;
    quantity: number;
  }>
): Promise<void> {
  const sortedItems = [...items].sort((a, b) => {
    if (a.productId !== b.productId) return a.productId - b.productId;
    return (a.variantId ?? 0) - (b.variantId ?? 0);
  });

  for (const item of sortedItems) {
    if (item.variantId != null) {
      const [restoredVariant] = await tx
        .update(productVariants)
        .set({
          stock: sql`${productVariants.stock} + ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(productVariants.id, item.variantId))
        .returning({ id: productVariants.id });

      if (restoredVariant) {
        await tx
          .update(products)
          .set({
            stock: sql`${products.stock} + ${item.quantity}`,
            updatedAt: new Date(),
          })
          .where(eq(products.id, item.productId));
      }
    } else if (item.variantSku) {
      // Fallback match by SKU if variantId was detached earlier
      const [restoredBySku] = await tx
        .update(productVariants)
        .set({
          stock: sql`${productVariants.stock} + ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(productVariants.productId, item.productId),
            eq(productVariants.sku, item.variantSku)
          )
        )
        .returning({ id: productVariants.id });

      if (restoredBySku) {
        await tx
          .update(products)
          .set({
            stock: sql`${products.stock} + ${item.quantity}`,
            updatedAt: new Date(),
          })
          .where(eq(products.id, item.productId));
      }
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
}
