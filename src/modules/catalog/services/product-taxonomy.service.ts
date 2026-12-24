import { eq } from "drizzle-orm";
import type { DbTransaction } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { slugify } from "@/src/shared/lib/utils";
import { brands, categories } from "../schema";

export async function resolveOrCreateBrandId(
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

export async function resolveOrCreateCategoryId(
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
