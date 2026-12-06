import { NextRequest } from "next/server";
import { requireAuth } from "@/src/lib/auth";
import { fail, handleApiError, ok } from "@/src/lib/response";
import { addToCartSchema, updateCartSchema } from "@/src/lib/validators";
import {
  addToCart,
  listCartItems,
  removeCartItem,
  updateCartItem,
} from "@/src/services/cart.service";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const rows = await listCartItems(auth.user.id);
    return ok(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = addToCartSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const { item, isNew } = await addToCart(auth.user.id, parsed.data);
    return ok(
      item,
      isNew ? "Ditambahkan ke keranjang" : "Keranjang diperbarui",
      isNew ? 201 : 200
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = updateCartSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const { deleted, item } = await updateCartItem(auth.user.id, parsed.data);
    return ok(
      item,
      deleted ? "Item dihapus dari keranjang" : "Kuantitas diperbarui"
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const sp = req.nextUrl.searchParams;
    const cartItemIdParam = sp.get("cartItemId");
    const productIdParam = sp.get("productId");
    const variantIdParam = sp.get("variantId");

    const cartItemId = cartItemIdParam ? parseInt(cartItemIdParam, 10) : undefined;
    const productId = productIdParam ? parseInt(productIdParam, 10) : undefined;
    const variantId = variantIdParam ? parseInt(variantIdParam, 10) : undefined;

    await removeCartItem(auth.user.id, {
      cartItemId: Number.isNaN(cartItemId) ? undefined : cartItemId,
      productId: Number.isNaN(productId) ? undefined : productId,
      variantId: Number.isNaN(variantId) ? undefined : variantId,
    });

    return ok(null, "Keranjang diperbarui");
  } catch (err) {
    return handleApiError(err);
  }
}
