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
  SQL,
} from "drizzle-orm";
import {
  db,
  brands,
  categories,
  productImages,
  products,
  productVariants,
} from "@/src/db";
import {
  AppError,
  buildPaginationMeta,
  PaginationMeta,
  PaginationParams,
} from "@/src/lib/response";
import { cleanupReplacedS3Urls } from "@/src/lib/s3";
import { slugify } from "@/src/lib/utils";

export interface ProductListFilters {
  q?: string | null;
  categoryIds?: number[];
  brandIds?: number[];
  minPrice?: number | null;
  maxPrice?: number | null;
  featured?: boolean;
  inStock?: boolean;
  sort?: string | null;
}

export interface ProductImageInput {
  url: string;
  alt?: string | null;
  sortOrder?: number;
  isPrimary?: boolean;
}

export interface ProductVariantInput {
  sku: string;
  name: string;
  attributes?: Record<string, string>;
  price: number;
  stock: number;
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
  imageUrl?: string | null;
  isFeatured?: boolean;
  images?: ProductImageInput[];
  variants?: ProductVariantInput[];
}

export type UpdateProductInput = Partial<CreateProductInput>;

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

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
    rating: string | null;
    imageUrl: string | null;
    isFeatured: boolean;
    brandId: number;
    categoryId: number;
    brandName: string | null;
    categoryName: string | null;
    variantCount: number;
  }>;
  meta: PaginationMeta;
}> {
  const conditions: SQL[] = [];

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
        rating: products.rating,
        imageUrl: products.imageUrl,
        isFeatured: products.isFeatured,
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

export async function getProductById(productId: number) {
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

  if (!product) {
    throw new AppError("Produk tidak ditemukan", 404);
  }
  return product;
}

export async function getProductBySlug(slug: string) {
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

  if (!product) {
    throw new AppError("Produk tidak ditemukan", 404);
  }
  return product;
}

export async function getProductByIdOrSlug(idOrSlug: string) {
  if (/^\d+$/.test(idOrSlug)) {
    return getProductById(parseInt(idOrSlug, 10));
  }
  return getProductBySlug(idOrSlug);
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

    const [created] = await tx
      .insert(products)
      .values({
        name: input.name,
        slug: uniqueSlug,
        description: input.description ?? null,
        brandId: resolvedBrandId,
        categoryId: resolvedCategoryId,
        price: input.price,
        stock: input.stock,
        imageUrl: primaryImage,
        isFeatured: input.isFeatured ?? false,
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
      .select({ imageUrl: productVariants.imageUrl })
      .from(productVariants)
      .where(eq(productVariants.productId, productId));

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
      await tx
        .delete(productVariants)
        .where(eq(productVariants.productId, productId));

      if (variants.length > 0) {
        await tx.insert(productVariants).values(
          variants.map((v) => ({
            productId,
            sku: v.sku,
            name: v.name,
            attributes: v.attributes ?? {},
            price: v.price,
            stock: v.stock,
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
