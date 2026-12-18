import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/src/modules/auth";
import {
  createOrderReturnSchema,
  requestOrderReturn,
  updateOrderReturnSchema,
  updateOrderReturnStatus,
} from "@/src/modules/orders";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return fail("ID pesanan tidak valid", 400);
    }

    const body = await req.json();
    const parsed = createOrderReturnSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Data pengajuan retur tidak valid",
        400
      );
    }

    const created = await requestOrderReturn({
      orderId,
      userId: auth.user.id,
      ...parsed.data,
    });

    return ok(created, "Pengajuan retur/refund berhasil dikirim", 201);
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
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return fail("ID pesanan tidak valid", 400);
    }

    const body = await req.json();
    const parsed = updateOrderReturnSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Data pembaruan retur tidak valid",
        400
      );
    }

    const updated = await updateOrderReturnStatus({
      orderId,
      status: parsed.data.status,
      adminNote: parsed.data.adminNote,
      actor: auth.user,
    });

    return ok(updated, "Status pengajuan retur berhasil diperbarui");
  } catch (err) {
    return handleApiError(err);
  }
}
