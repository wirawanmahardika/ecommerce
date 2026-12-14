import { NextRequest } from "next/server";
import { requireAdmin } from "@/src/modules/auth";
import {
  categorySchema,
  deleteCategory,
  updateCategory,
} from "@/src/modules/catalog";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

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

    const updated = await updateCategory(catId, parsed.data);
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

    const deleted = await deleteCategory(catId);
    return ok(deleted, "Kategori berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
