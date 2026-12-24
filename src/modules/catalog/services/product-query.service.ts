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
  type SQL,
} from "drizzle-orm";
import { db } from "@/src/shared/db";
import {
  AppError,
  buildPaginationMeta,
  type PaginationMeta,
  type PaginationParams,
} from "@/src/shared/lib/response";
import type { ProductListFilters } from "../catalog.contract";
import { brands, categories, products, productVariants } from "../schema";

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

export async function getCatalogAnalytics() {
  const [
    [productCount],
    [categoryCount],
    [brandCount],
    [lowStockCount],
    lowStockProducts,
  ] = await Promise.all([
    db
      .select({ total: count() })
      .from(products)
      .where(eq(products.isActive, true)),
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
