import { NextRequest } from "next/server";
import { requireAuth } from "@/src/modules/auth";
import { checkRateLimits } from "@/src/modules/rate-limit";
import {
  validateVoucherForSubtotal,
  validateVoucherSchema,
} from "@/src/modules/vouchers";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const limited = await checkRateLimits([
      {
        scope: "voucher_chk",
        identifier: auth.user.id,
        limit: 20,
        windowSeconds: 15 * 60,
      },
    ]);
    if (limited) return limited;

    const body = await req.json();
    const parsed = validateVoucherSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const result = await validateVoucherForSubtotal(
      parsed.data.code,
      parsed.data.subtotal,
      auth.user.id
    );

    return ok(
      {
        id: result.voucher.id,
        code: result.voucher.code,
        description: result.voucher.description,
        discountType: result.voucher.discountType,
        discountValue: result.voucher.discountValue,
        discountAmount: result.discountAmount,
      },
      "Voucher berhasil diterapkan"
    );
  } catch (err) {
    return handleApiError(err);
  }
}
