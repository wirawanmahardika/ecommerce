import { NextRequest } from "next/server";
import { requireAdmin } from "@/src/modules/auth";
import { brandSchema, deleteBrand, updateBrand } from "@/src/modules/catalog";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const brandId = parseInt(id, 10);
    if (Number.isNaN(brandId)) {
      return fail("ID brand tidak valid", 400);
    }

    const body = await req.json();
    const parsed = brandSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const updated = await updateBrand(brandId, parsed.data);
    return ok(updated, "Brand berhasil diperbarui");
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
    const brandId = parseInt(id, 10);
    if (Number.isNaN(brandId)) {
      return fail("ID brand tidak valid", 400);
    }

    const deleted = await deleteBrand(brandId);
    return ok(deleted, "Brand berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
