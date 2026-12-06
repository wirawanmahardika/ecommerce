import { NextRequest } from "next/server";
import { asc, desc, eq, isNotNull } from "drizzle-orm";
import { db, categories, products } from "@/src/db";
import { requireAdmin } from "@/src/lib/auth";
import { fail, handleApiError, ok } from "@/src/lib/response";
import { categorySchema } from "@/src/lib/validators";
import { slugify } from "@/src/lib/utils";

type CategoryRow = typeof categories.$inferSelect & {
  previewImageUrl?: string | null;
};
interface CategoryTreeNode extends CategoryRow {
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

export async function GET(req: NextRequest) {
  try {
    const asTree = req.nextUrl.searchParams.get("tree") === "true";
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

    return ok(asTree ? buildCategoryTree(data) : data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    if (parsed.data.parentId) {
      const [parent] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.id, parsed.data.parentId))
        .limit(1);
      if (!parent) {
        return fail("Kategori induk tidak ditemukan", 404);
      }
    }

    const [created] = await db
      .insert(categories)
      .values({
        name: parsed.data.name,
        slug: slugify(parsed.data.name),
        imageUrl: parsed.data.imageUrl ?? null,
        parentId: parsed.data.parentId ?? null,
      })
      .returning();

    return ok(created, "Kategori berhasil ditambahkan", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
