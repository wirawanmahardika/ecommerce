import { NextRequest } from "next/server";
import { getAdminSessionUser, requireAdmin } from "@/src/modules/auth";
import {
  deleteProduct,
  getProductByIdOrSlug,
  updateProduct,
  updateProductSchema,
} from "@/src/modules/catalog";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id.trim()) {
      return fail("ID atau slug produk tidak valid", 400);
    }

    const adminUser = await getAdminSessionUser();
    const product = await getProductByIdOrSlug(id.trim(), {
      includeInactive: Boolean(adminUser),
    });
    return ok(product);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const productId = parseInt(id, 10);
    if (Number.isNaN(productId)) {
      return fail("ID produk tidak valid", 400);
    }

    const body = await req.json();
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const updated = await updateProduct(productId, parsed.data);
    return ok(updated, "Produk berhasil diperbarui");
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
    const productId = parseInt(id, 10);
    if (Number.isNaN(productId)) {
      return fail("ID produk tidak valid", 400);
    }

    const deleted = await deleteProduct(productId);
    return ok(deleted, "Produk berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
