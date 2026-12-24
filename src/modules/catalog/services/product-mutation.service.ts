import { and, eq, inArray } from "drizzle-orm";
import { db, type DbTransaction } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls } from "@/src/shared/lib/s3";
import { slugify } from "@/src/shared/lib/utils";
import type {
  CreateProductInput,
  ProductVariantInput,
  UpdateProductInput,
} from "../catalog.contract";
import { productImages, products, productVariants } from "../schema";
import {
  resolveOrCreateBrandId,
  resolveOrCreateCategoryId,
} from "./product-taxonomy.service";

export async function createProduct(input: CreateProductInput) {
  const baseSlug = slugify(input.name);
  const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`;

  const primaryImage =
    input.imageUrl ??
    input.images?.find((img) => img.isPrimary)?.url ??
    input.images?.[0]?.url ??
    null;

  return db.transaction(async (tx) => {
    const resolvedBrandId = await resolveOrCreateBrandId(tx, {
      brandId: input.brandId,
      brandName: input.brandName,
    });
    const resolvedCategoryId = await resolveOrCreateCategoryId(tx, {
      categoryId: input.categoryId,
      categoryName: input.categoryName,
    });

    const syncedStock =
      input.variants && input.variants.length > 0
        ? input.variants.reduce((sum, v) => sum + v.stock, 0)
        : input.stock;

    const [created] = await tx
      .insert(products)
      .values({
        name: input.name,
        slug: uniqueSlug,
        description: input.description ?? null,
        brandId: resolvedBrandId,
        categoryId: resolvedCategoryId,
        price: input.price,
        stock: syncedStock,
        weightGrams: input.weightGrams ?? 500,
        imageUrl: primaryImage,
        isFeatured: input.isFeatured ?? false,
        isActive: input.isActive ?? true,
      })
      .returning();

    if (input.images && input.images.length > 0) {
      await tx.insert(productImages).values(
        input.images.map((img, idx) => ({
          productId: created.id,
          url: img.url,
          alt: img.alt ?? null,
          sortOrder: img.sortOrder ?? idx,
          isPrimary: img.isPrimary ?? idx === 0,
        }))
      );
    }

    if (input.variants && input.variants.length > 0) {
      await tx.insert(productVariants).values(
        input.variants.map((v) => ({
          productId: created.id,
          sku: v.sku,
          name: v.name,
          attributes: v.attributes ?? {},
          price: v.price,
          stock: v.stock,
          weightGrams: v.weightGrams ?? null,
          imageUrl: v.imageUrl ?? null,
        }))
      );
    }

    return created;
  });
}

export async function updateProduct(
  productId: number,
  input: UpdateProductInput
) {
  const { images, variants, brandName, categoryName, ...productFields } = input;

  const { updated, oldUrls, newUrls } = await db.transaction(async (tx) => {
    const [existingProduct] = await tx
      .select({ imageUrl: products.imageUrl })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);

    if (!existingProduct) {
      throw new AppError("Produk tidak ditemukan", 404);
    }

    const updateSet: typeof productFields & { updatedAt: Date } = {
      ...productFields,
      updatedAt: new Date(),
    };

    if (brandName !== undefined || productFields.brandId !== undefined) {
      updateSet.brandId = await resolveOrCreateBrandId(tx, {
        brandId: productFields.brandId,
        brandName,
      });
    }

    if (categoryName !== undefined || productFields.categoryId !== undefined) {
      updateSet.categoryId = await resolveOrCreateCategoryId(tx, {
        categoryId: productFields.categoryId,
        categoryName,
      });
    }

    const existingImages = await tx
      .select({ url: productImages.url })
      .from(productImages)
      .where(eq(productImages.productId, productId));

    const existingVariants = await tx
      .select({
        id: productVariants.id,
        sku: productVariants.sku,
        imageUrl: productVariants.imageUrl,
      })
      .from(productVariants)
      .where(eq(productVariants.productId, productId));

    if (variants !== undefined && variants.length > 0) {
      updateSet.stock = variants.reduce((sum, v) => sum + v.stock, 0);
    }

    const [saved] = await tx
      .update(products)
      .set(updateSet)
      .where(eq(products.id, productId))
      .returning();

    if (images !== undefined) {
      await tx
        .delete(productImages)
        .where(eq(productImages.productId, productId));

      if (images.length > 0) {
        await tx.insert(productImages).values(
          images.map((img, idx) => ({
            productId,
            url: img.url,
            alt: img.alt ?? null,
            sortOrder: img.sortOrder ?? idx,
            isPrimary: img.isPrimary ?? idx === 0,
          }))
        );
      }
    }

    if (variants !== undefined) {
      // Upsert variants in-place by id or SKU so existing cart_items & order_items keep their variantId
      const existingById = new Map(existingVariants.map((ev) => [ev.id, ev]));
      const existingBySku = new Map(
        existingVariants.map((ev) => [ev.sku.trim().toLowerCase(), ev])
      );

      const matchedExistingIds = new Set<number>();
      const toUpdate: Array<{ id: number; data: ProductVariantInput }> = [];
      const toInsert: ProductVariantInput[] = [];

      for (const v of variants) {
        const matchById = v.id != null ? existingById.get(v.id) : undefined;
        const matchBySku = existingBySku.get(v.sku.trim().toLowerCase());
        const matched =
          matchById && !matchedExistingIds.has(matchById.id)
            ? matchById
            : matchBySku && !matchedExistingIds.has(matchBySku.id)
              ? matchBySku
              : undefined;

        if (matched) {
          matchedExistingIds.add(matched.id);
          toUpdate.push({ id: matched.id, data: v });
        } else {
          toInsert.push(v);
        }
      }

      const idsToDelete = existingVariants
        .filter((ev) => !matchedExistingIds.has(ev.id))
        .map((ev) => ev.id);

      if (idsToDelete.length > 0) {
        await tx
          .delete(productVariants)
          .where(
            and(
              eq(productVariants.productId, productId),
              inArray(productVariants.id, idsToDelete)
            )
          );
      }

      for (const item of toUpdate) {
        await tx
          .update(productVariants)
          .set({
            sku: item.data.sku,
            name: item.data.name,
            attributes: item.data.attributes ?? {},
            price: item.data.price,
            stock: item.data.stock,
            weightGrams: item.data.weightGrams ?? null,
            imageUrl: item.data.imageUrl ?? null,
            updatedAt: new Date(),
          })
          .where(eq(productVariants.id, item.id));
      }

      if (toInsert.length > 0) {
        await tx.insert(productVariants).values(
          toInsert.map((v) => ({
            productId,
            sku: v.sku,
            name: v.name,
            attributes: v.attributes ?? {},
            price: v.price,
            stock: v.stock,
            weightGrams: v.weightGrams ?? null,
            imageUrl: v.imageUrl ?? null,
          }))
        );
      }
    }

    const collectedOldUrls: Array<string | null | undefined> = [];
    const collectedNewUrls: Array<string | null | undefined> = [];

    if (productFields.imageUrl !== undefined) {
      collectedOldUrls.push(existingProduct.imageUrl);
      collectedNewUrls.push(saved.imageUrl);
    } else {
      collectedNewUrls.push(saved.imageUrl);
    }

    if (images !== undefined) {
      collectedOldUrls.push(...existingImages.map((img) => img.url));
      collectedNewUrls.push(...images.map((img) => img.url));
    } else {
      collectedNewUrls.push(...existingImages.map((img) => img.url));
    }

    if (variants !== undefined) {
      collectedOldUrls.push(...existingVariants.map((v) => v.imageUrl));
      collectedNewUrls.push(...variants.map((v) => v.imageUrl));
    } else {
      collectedNewUrls.push(...existingVariants.map((v) => v.imageUrl));
    }

    return {
      updated: saved,
      oldUrls: collectedOldUrls,
      newUrls: collectedNewUrls,
    };
  });

  await cleanupReplacedS3Urls(oldUrls, newUrls);

  return updated;
}

export async function deleteProduct(productId: number) {
  const existingImages = await db
    .select({ url: productImages.url })
    .from(productImages)
    .where(eq(productImages.productId, productId));

  const existingVariants = await db
    .select({ imageUrl: productVariants.imageUrl })
    .from(productVariants)
    .where(eq(productVariants.productId, productId));

  const [deleted] = await db
    .delete(products)
    .where(eq(products.id, productId))
    .returning();

  if (!deleted) {
    throw new AppError("Produk tidak ditemukan", 404);
  }

  await cleanupReplacedS3Urls(
    [
      deleted.imageUrl,
      ...existingImages.map((i) => i.url),
      ...existingVariants.map((v) => v.imageUrl),
    ],
    []
  );

  return deleted;
}

export async function updateProductRating(
  tx: DbTransaction,
  productId: number,
  rating: string
): Promise<void> {
  await tx
    .update(products)
    .set({
      rating,
      updatedAt: new Date(),
    })
    .where(eq(products.id, productId));
}
