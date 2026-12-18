import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  sql,
  SQL,
} from "drizzle-orm";
import { db, type DbExecutor, type DbTransaction } from "@/src/shared/db";
import {
  AppError,
  buildPaginationMeta,
  PaginationMeta,
  PaginationParams,
} from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls } from "@/src/shared/lib/s3";
import { slugify } from "@/src/shared/lib/utils";
import {
  brands,
  categories,
  productImages,
  products,
  productVariants,
} from "./schema";

export interface ProductListFilters {
  q?: string | null;
  categoryIds?: number[];
  brandIds?: number[];
  minPrice?: number | null;
  maxPrice?: number | null;
  featured?: boolean;
  inStock?: boolean;
  includeInactive?: boolean;
  isActive?: boolean;
  sort?: string | null;
}

export interface ProductImageInput {
  url: string;
  alt?: string | null;
  sortOrder?: number;
  isPrimary?: boolean;
}

export interface ProductVariantInput {
  id?: number;
  sku: string;
  name: string;
  attributes?: Record<string, string>;
  price: number;
  stock: number;
  weightGrams?: number | null;
  imageUrl?: string | null;
}

export interface CreateProductInput {
  name: string;
  description?: string | null;
  brandId?: number;
  brandName?: string;
  categoryId?: number;
  categoryName?: string;
  price: number;
  stock: number;
  weightGrams?: number;
  imageUrl?: string | null;
  isFeatured?: boolean;
  isActive?: boolean;
  images?: ProductImageInput[];
  variants?: ProductVariantInput[];
}

export type UpdateProductInput = Partial<CreateProductInput>;

export interface ReservedOrderItem {
  productId: number;
  variantId: number | null;
  productName: string;
  productImageUrl: string | null;
  variantName: string | null;
  variantSku: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

async function resolveOrCreateBrandId(
  tx: DbTransaction,
  input: { brandId?: number; brandName?: string }
): Promise<number> {
  const trimmedName = input.brandName?.trim();
  if (trimmedName) {
    const slug = slugify(trimmedName);
    if (!slug) {
      throw new AppError("Nama brand tidak valid", 400);
    }

    const [existing] = await tx
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.slug, slug))
      .limit(1);

    if (existing) {
      return existing.id;
    }

    const [inserted] = await tx
      .insert(brands)
      .values({ name: trimmedName, slug })
      .onConflictDoNothing()
      .returning({ id: brands.id });

    if (inserted) {
      return inserted.id;
    }

    const [concurrent] = await tx
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.slug, slug))
      .limit(1);

    if (concurrent) {
      return concurrent.id;
    }

    throw new AppError("Gagal memproses brand", 500);
  }

  if (input.brandId != null) {
    return input.brandId;
  }

  throw new AppError("Brand wajib diisi", 400);
}

async function resolveOrCreateCategoryId(
  tx: DbTransaction,
  input: { categoryId?: number; categoryName?: string }
): Promise<number> {
  const trimmedName = input.categoryName?.trim();
  if (trimmedName) {
    const slug = slugify(trimmedName);
    if (!slug) {
      throw new AppError("Nama kategori tidak valid", 400);
    }

    const [existing] = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, slug))
      .limit(1);

    if (existing) {
      return existing.id;
    }

    const [inserted] = await tx
      .insert(categories)
      .values({ name: trimmedName, slug })
      .onConflictDoNothing()
      .returning({ id: categories.id });

    if (inserted) {
      return inserted.id;
    }

    const [concurrent] = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, slug))
      .limit(1);

    if (concurrent) {
      return concurrent.id;
    }

    throw new AppError("Gagal memproses kategori", 500);
  }

  if (input.categoryId != null) {
    return input.categoryId;
  }

  throw new AppError("Kategori wajib diisi", 400);
}

export async function listProducts(
  filters: ProductListFilters,
  pagination: PaginationParams
): Promise<{
  items: Array<{
    id: number;
    name: string;
    slug: string;
    description: string | null;
    price: number;
    stock: number;
    weightGrams: number;
    rating: string | null;
    imageUrl: string | null;
    isFeatured: boolean;
    isActive: boolean;
    brandId: number;
    categoryId: number;
    brandName: string | null;
    categoryName: string | null;
    variantCount: number;
  }>;
  meta: PaginationMeta;
}> {
  const conditions: SQL[] = [];

  if (filters.isActive !== undefined) {
    conditions.push(eq(products.isActive, filters.isActive));
  } else if (!filters.includeInactive) {
    conditions.push(eq(products.isActive, true));
  }
  if (filters.q) conditions.push(ilike(products.name, `%${filters.q}%`));
  if (filters.featured) conditions.push(eq(products.isFeatured, true));
  if (filters.inStock) conditions.push(gte(products.stock, 1));
  if (filters.minPrice != null && Number.isFinite(filters.minPrice)) {
    conditions.push(gte(products.price, filters.minPrice));
  }
  if (filters.maxPrice != null && Number.isFinite(filters.maxPrice)) {
    conditions.push(lte(products.price, filters.maxPrice));
  }
  if (filters.categoryIds && filters.categoryIds.length > 0) {
    conditions.push(inArray(products.categoryId, filters.categoryIds));
  }
  if (filters.brandIds && filters.brandIds.length > 0) {
    conditions.push(inArray(products.brandId, filters.brandIds));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const orderClause =
    filters.sort === "price_asc"
      ? asc(products.price)
      : filters.sort === "price_desc"
        ? desc(products.price)
        : desc(products.createdAt);

  const [countResult, rows] = await Promise.all([
    db.select({ total: count() }).from(products).where(whereClause),
    db
      .select({
        id: products.id,
        name: products.name,
        slug: products.slug,
        description: products.description,
        price: products.price,
        stock: products.stock,
        weightGrams: products.weightGrams,
        rating: products.rating,
        imageUrl: products.imageUrl,
        isFeatured: products.isFeatured,
        isActive: products.isActive,
        brandId: products.brandId,
        categoryId: products.categoryId,
        brandName: brands.name,
        categoryName: categories.name,
      })
      .from(products)
      .leftJoin(brands, eq(products.brandId, brands.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(whereClause)
      .orderBy(orderClause)
      .limit(pagination.limit)
      .offset(pagination.offset),
  ]);

  const productIds = rows.map((r) => r.id);
  const variantCountMap = new Map<number, number>();
  if (productIds.length > 0) {
    const variantCounts = await db
      .select({
        productId: productVariants.productId,
        total: count(),
      })
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds))
      .groupBy(productVariants.productId);

    for (const vc of variantCounts) {
      variantCountMap.set(vc.productId, Number(vc.total));
    }
  }

  const total = Number(countResult[0]?.total ?? 0);
  return {
    items: rows.map((row) => ({
      ...row,
      variantCount: variantCountMap.get(row.id) ?? 0,
    })),
    meta: buildPaginationMeta(total, pagination.page, pagination.limit),
  };
}

export async function getProductById(
  productId: number,
  options?: { includeInactive?: boolean }
) {
  const product = await db.query.products.findFirst({
    where: { id: productId },
    with: {
      brand: true,
      category: true,
      images: {
        orderBy: { sortOrder: "asc" },
      },
      variants: {
        orderBy: { id: "asc" },
      },
    },
  });

  if (!product || (!options?.includeInactive && !product.isActive)) {
    throw new AppError("Produk tidak ditemukan", 404);
  }
  return product;
}

export async function getProductBySlug(
  slug: string,
  options?: { includeInactive?: boolean }
) {
  const product = await db.query.products.findFirst({
    where: { slug },
    with: {
      brand: true,
      category: true,
      images: {
        orderBy: { sortOrder: "asc" },
      },
      variants: {
        orderBy: { id: "asc" },
      },
    },
  });

  if (!product || (!options?.includeInactive && !product.isActive)) {
    throw new AppError("Produk tidak ditemukan", 404);
  }
  return product;
}

export async function getProductByIdOrSlug(
  idOrSlug: string,
  options?: { includeInactive?: boolean }
) {
  if (/^\d+$/.test(idOrSlug)) {
    return getProductById(parseInt(idOrSlug, 10), options);
  }
  return getProductBySlug(idOrSlug, options);
}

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

// --- Cross-module domain contracts ---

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

export async function getProductsByIdsForWishlist(productIds: number[]) {
  const uniqueIds = Array.from(new Set(productIds));
  if (uniqueIds.length === 0) return [];

  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      description: products.description,
      price: products.price,
      stock: products.stock,
      rating: products.rating,
      imageUrl: products.imageUrl,
      isActive: products.isActive,
      brandName: brands.name,
      categoryName: categories.name,
    })
    .from(products)
    .leftJoin(brands, eq(products.brandId, brands.id))
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(and(inArray(products.id, uniqueIds), eq(products.isActive, true)));

  const variantCounts = await db
    .select({
      productId: productVariants.productId,
      total: count(),
    })
    .from(productVariants)
    .where(inArray(productVariants.productId, uniqueIds))
    .groupBy(productVariants.productId);

  const variantMap = new Map(
    variantCounts.map((vc) => [vc.productId, Number(vc.total)])
  );

  return rows.map((row) => ({
    ...row,
    variantCount: variantMap.get(row.id) ?? 0,
  }));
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

export async function getCatalogAnalytics() {
  const [
    [productCount],
    [categoryCount],
    [brandCount],
    [lowStockCount],
    lowStockProducts,
  ] = await Promise.all([
    db.select({ total: count() }).from(products).where(eq(products.isActive, true)),
    db.select({ total: count() }).from(categories),
    db.select({ total: count() }).from(brands),
    db
      .select({ total: count() })
      .from(products)
      .where(and(eq(products.isActive, true), lte(products.stock, 5))),
    db
      .select({
        id: products.id,
        name: products.name,
        stock: products.stock,
        price: products.price,
        imageUrl: products.imageUrl,
      })
      .from(products)
      .where(and(eq(products.isActive, true), lte(products.stock, 5)))
      .orderBy(products.stock, desc(products.updatedAt))
      .limit(5),
  ]);

  return {
    products: Number(productCount?.total ?? 0),
    categories: Number(categoryCount?.total ?? 0),
    brands: Number(brandCount?.total ?? 0),
    lowStockCount: Number(lowStockCount?.total ?? 0),
    lowStockProducts,
  };
}
