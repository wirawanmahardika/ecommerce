import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/src/lib/auth";
import { fail, handleApiError, ok } from "@/src/lib/response";
import { updateOrderStatusSchema } from "@/src/lib/validators";
import { deleteOrder, updateOrderStatus } from "@/src/services/order.service";

export async function PATCH(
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
    const parsed = updateOrderStatusSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Status pesanan tidak valid",
        400
      );
    }

    const updated = await updateOrderStatus({
      orderId,
      nextStatus: parsed.data.status,
      actor: auth.user,
      courier: parsed.data.courier,
      trackingNumber: parsed.data.trackingNumber,
    });

    return ok(updated, `Status pesanan diubah ke ${parsed.data.status}`);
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
    const orderId = parseInt(id, 10);
    if (Number.isNaN(orderId)) {
      return fail("ID pesanan tidak valid", 400);
    }

    const deleted = await deleteOrder(orderId);
    return ok(deleted, "Pesanan berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
