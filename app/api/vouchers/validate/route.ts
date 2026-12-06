import { NextRequest } from "next/server";
import { requireAuth } from "@/src/lib/auth";
import { fail, handleApiError, ok } from "@/src/lib/response";
import { validateVoucherSchema } from "@/src/lib/validators";
import { validateVoucherForSubtotal } from "@/src/services/voucher.service";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = validateVoucherSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const result = await validateVoucherForSubtotal(
      parsed.data.code,
      parsed.data.subtotal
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
