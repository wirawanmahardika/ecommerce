import { NextRequest } from "next/server";
import { requireAuth } from "@/src/lib/auth";
import { fail, handleApiError, ok } from "@/src/lib/response";
import { uploadPaymentProofSchema } from "@/src/lib/validators";
import { submitPaymentProof } from "@/src/services/order.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const orderId = parseInt(id, 10);
    if (Number.isNaN(orderId)) {
      return fail("ID pesanan tidak valid", 400);
    }

    const body = await req.json();
    const parsed = uploadPaymentProofSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Bukti pembayaran tidak valid",
        400
      );
    }

    const updated = await submitPaymentProof({
      orderId,
      userId: auth.user.id,
      paymentProofUrl: parsed.data.paymentProofUrl,
    });

    return ok(
      updated,
      "Bukti pembayaran berhasil diunggah, menunggu validasi admin"
    );
  } catch (err) {
    return handleApiError(err);
  }
}
