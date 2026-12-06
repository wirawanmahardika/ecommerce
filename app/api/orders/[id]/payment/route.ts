import { NextRequest } from "next/server";
import { requireAdmin } from "@/src/lib/auth";
import { fail, handleApiError, ok } from "@/src/lib/response";
import { validatePaymentSchema } from "@/src/lib/validators";
import { validateOrderPayment } from "@/src/services/order.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const orderId = parseInt(id, 10);
    if (Number.isNaN(orderId)) {
      return fail("ID pesanan tidak valid", 400);
    }

    const body = await req.json();
    const parsed = validatePaymentSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Data validasi tidak valid",
        400
      );
    }

    const updated = await validateOrderPayment({
      orderId,
      action: parsed.data.action,
      note: parsed.data.note,
      actor: auth.user,
    });

    return ok(
      updated,
      parsed.data.action === "approve"
        ? "Pembayaran berhasil divalidasi (Lunas)"
        : "Bukti pembayaran ditolak"
    );
  } catch (err) {
    return handleApiError(err);
  }
}
