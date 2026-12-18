import { NextRequest } from "next/server";
import { recordAdminAuditLog } from "@/src/modules/audit";
import { requireAdmin } from "@/src/modules/auth";
import {
  validateOrderPayment,
  validatePaymentSchema,
} from "@/src/modules/orders";
import { getClientIp } from "@/src/modules/rate-limit";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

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

    await recordAdminAuditLog({
      adminId: auth.user.id,
      adminUsername: auth.user.username,
      action: `order.payment.${parsed.data.action}`,
      targetType: "order",
      targetId: orderId,
      details: {
        action: parsed.data.action,
        note: parsed.data.note ?? null,
      },
      ipAddress: getClientIp(req),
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
