import { asc, eq } from "drizzle-orm";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls, deleteS3ByUrl } from "@/src/shared/lib/s3";
import { slugify } from "@/src/shared/lib/utils";
import { brands } from "./schema";

export async function listBrands() {
  return db.select().from(brands).orderBy(asc(brands.name));
}

export async function createBrand(input: {
  name: string;
  logoUrl?: string | null;
}) {
  const [created] = await db
    .insert(brands)
    .values({
      name: input.name,
      slug: slugify(input.name),
      logoUrl: input.logoUrl ?? null,
    })
    .returning();

  return created;
}

export async function updateBrand(
  brandId: number,
  input: { name: string; logoUrl?: string | null }
) {
  const [existing] = await db
    .select({ logoUrl: brands.logoUrl })
    .from(brands)
    .where(eq(brands.id, brandId))
    .limit(1);

  if (!existing) {
    throw new AppError("Brand tidak ditemukan", 404);
  }

  const nextLogoUrl = input.logoUrl ?? null;

  const [updated] = await db
    .update(brands)
    .set({
      name: input.name,
      slug: slugify(input.name),
      logoUrl: nextLogoUrl,
    })
    .where(eq(brands.id, brandId))
    .returning();

  await cleanupReplacedS3Urls([existing.logoUrl], [nextLogoUrl]);

  return updated;
}

export async function deleteBrand(brandId: number) {
  const [deleted] = await db
    .delete(brands)
    .where(eq(brands.id, brandId))
    .returning();

  if (!deleted) {
    throw new AppError("Brand tidak ditemukan", 404);
  }

  await deleteS3ByUrl(deleted.logoUrl);
  return deleted;
}
