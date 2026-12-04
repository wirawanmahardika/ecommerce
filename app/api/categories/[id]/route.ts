import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, categories } from "@/src/db";
import { requireAdmin } from "@/src/lib/auth";
import { fail, handleApiError, ok } from "@/src/lib/response";
import { cleanupReplacedS3Urls, deleteS3ByUrl } from "@/src/lib/s3";
import { slugify } from "@/src/lib/utils";
import { categorySchema } from "@/src/lib/validators";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const catId = parseInt(id, 10);
    if (Number.isNaN(catId)) {
      return fail("ID kategori tidak valid", 400);
    }

    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    if (parsed.data.parentId === catId) {
      return fail(
        "Kategori tidak boleh menjadi induk bagi dirinya sendiri",
        400
      );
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

    const [existing] = await db
      .select({ imageUrl: categories.imageUrl })
      .from(categories)
      .where(eq(categories.id, catId))
      .limit(1);

    if (!existing) return fail("Kategori tidak ditemukan", 404);

    const nextImageUrl = parsed.data.imageUrl ?? null;

    const [updated] = await db
      .update(categories)
      .set({
        name: parsed.data.name,
        slug: slugify(parsed.data.name),
        imageUrl: nextImageUrl,
        parentId: parsed.data.parentId ?? null,
      })
      .where(eq(categories.id, catId))
      .returning();

    await cleanupReplacedS3Urls([existing.imageUrl], [nextImageUrl]);

    return ok(updated, "Kategori berhasil diperbarui");
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const catId = parseInt(id, 10);
    if (Number.isNaN(catId)) {
      return fail("ID kategori tidak valid", 400);
    }

    const [deleted] = await db
      .delete(categories)
      .where(eq(categories.id, catId))
      .returning();

    if (!deleted) return fail("Kategori tidak ditemukan", 404);

    await deleteS3ByUrl(deleted.imageUrl);

    return ok(deleted, "Kategori berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
