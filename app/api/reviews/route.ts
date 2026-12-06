import { NextRequest } from "next/server";
import { requireAuth } from "@/src/lib/auth";
import {
  fail,
  handleApiError,
  ok,
  okPaginated,
  parsePagination,
} from "@/src/lib/response";
import { createReviewSchema } from "@/src/lib/validators";
import {
  listProductReviews,
  upsertVerifiedReview,
} from "@/src/services/review.service";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const productIdParam = sp.get("productId");
    const productId = productIdParam ? parseInt(productIdParam, 10) : NaN;
    if (Number.isNaN(productId) || productId <= 0) {
      return fail("Parameter productId tidak valid", 400);
    }

    const pagination = parsePagination(sp, 10, 50);
    const { items, meta } = await listProductReviews(productId, pagination);
    return okPaginated(items, meta);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = createReviewSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const { review, isNew, productRating } = await upsertVerifiedReview(
      auth.user.id,
      parsed.data
    );

    return ok(
      { ...review, productRating },
      isNew ? "Ulasan berhasil dikirim" : "Ulasan berhasil diperbarui",
      isNew ? 201 : 200
    );
  } catch (err) {
    return handleApiError(err);
  }
}
