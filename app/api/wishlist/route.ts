import { NextRequest } from "next/server";
import { getSessionUser, requireAuth } from "@/src/modules/auth";
import {
  listWishlist,
  listWishlistProductIds,
  removeWishlistItem,
  toggleWishlistItem,
  toggleWishlistSchema,
} from "@/src/modules/wishlist";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET(req: NextRequest) {
  try {
    const idsOnly = req.nextUrl.searchParams.get("idsOnly") === "true";
    const user = await getSessionUser();

    if (!user) {
      if (idsOnly) return ok([]);
      return fail("Sesi login tidak ditemukan atau telah berakhir", 401);
    }

    if (idsOnly) {
      const ids = await listWishlistProductIds(user.id);
      return ok(ids);
    }

    const items = await listWishlist(user.id);
    return ok(items);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = toggleWishlistSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const result = await toggleWishlistItem(auth.user.id, parsed.data.productId);
    return ok(
      result,
      result.wishlisted
        ? "Produk ditambahkan ke wishlist"
        : "Produk dihapus dari wishlist"
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const rawId = req.nextUrl.searchParams.get("productId");
    const productId = rawId ? parseInt(rawId, 10) : NaN;
    if (Number.isNaN(productId) || productId <= 0) {
      return fail("ID produk tidak valid", 400);
    }

    await removeWishlistItem(auth.user.id, productId);
    return ok({ productId }, "Produk dihapus dari wishlist");
  } catch (err) {
    return handleApiError(err);
  }
}
