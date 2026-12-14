import { asc, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls, deleteS3ByUrl } from "@/src/shared/lib/s3";
import { slugify } from "@/src/shared/lib/utils";
import { categories, products } from "./schema";

export type CategoryRow = typeof categories.$inferSelect & {
  previewImageUrl?: string | null;
};

export interface CategoryTreeNode extends CategoryRow {
  children: CategoryTreeNode[];
}

function buildCategoryTree(rows: CategoryRow[]): CategoryTreeNode[] {
  const map = new Map<number, CategoryTreeNode>();
  for (const row of rows) {
    map.set(row.id, { ...row, children: [] });
  }

  const roots: CategoryTreeNode[] = [];
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export async function listCategories(asTree = false) {
  const [rows, productImagesByCategory] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.name)),
    db
      .select({
        categoryId: products.categoryId,
        imageUrl: products.imageUrl,
      })
      .from(products)
      .where(isNotNull(products.imageUrl))
      .orderBy(desc(products.isFeatured), desc(products.createdAt)),
  ]);

  const previewMap = new Map<number, string>();
  for (const p of productImagesByCategory) {
    if (p.imageUrl && !previewMap.has(p.categoryId)) {
      previewMap.set(p.categoryId, p.imageUrl);
    }
  }

  const data: CategoryRow[] = rows.map((row) => ({
    ...row,
    previewImageUrl: row.imageUrl ?? previewMap.get(row.id) ?? null,
  }));

  return asTree ? buildCategoryTree(data) : data;
}

export async function createCategory(input: {
  name: string;
  imageUrl?: string | null;
  parentId?: number | null;
}) {
  if (input.parentId) {
    const [parent] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.id, input.parentId))
      .limit(1);
    if (!parent) {
      throw new AppError("Kategori induk tidak ditemukan", 404);
    }
  }

  const [created] = await db
    .insert(categories)
    .values({
      name: input.name,
      slug: slugify(input.name),
      imageUrl: input.imageUrl ?? null,
      parentId: input.parentId ?? null,
    })
    .returning();

  return created;
}

export async function updateCategory(
  categoryId: number,
  input: {
    name: string;
    imageUrl?: string | null;
    parentId?: number | null;
  }
) {
  if (input.parentId === categoryId) {
    throw new AppError(
      "Kategori tidak boleh menjadi induk bagi dirinya sendiri",
      400
    );
  }

  if (input.parentId) {
    const [parent] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.id, input.parentId))
      .limit(1);
    if (!parent) {
      throw new AppError("Kategori induk tidak ditemukan", 404);
    }
  }

  const [existing] = await db
    .select({ imageUrl: categories.imageUrl })
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1);

  if (!existing) {
    throw new AppError("Kategori tidak ditemukan", 404);
  }

  const nextImageUrl = input.imageUrl ?? null;

  const [updated] = await db
    .update(categories)
    .set({
      name: input.name,
      slug: slugify(input.name),
      imageUrl: nextImageUrl,
      parentId: input.parentId ?? null,
    })
    .where(eq(categories.id, categoryId))
    .returning();

  await cleanupReplacedS3Urls([existing.imageUrl], [nextImageUrl]);

  return updated;
}

export async function deleteCategory(categoryId: number) {
  const [deleted] = await db
    .delete(categories)
    .where(eq(categories.id, categoryId))
    .returning();

  if (!deleted) {
    throw new AppError("Kategori tidak ditemukan", 404);
  }

  await deleteS3ByUrl(deleted.imageUrl);
  return deleted;
}
