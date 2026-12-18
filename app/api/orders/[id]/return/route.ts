import { NextRequest } from "next/server";
import { recordAdminAuditLog } from "@/src/modules/audit";
import { requireAnyActor, requireAuth } from "@/src/modules/auth";
import {
  createOrderReturnSchema,
  requestOrderReturn,
  submitReturnShipment,
  submitReturnTrackingSchema,
  updateOrderReturnSchema,
  updateOrderReturnStatus,
} from "@/src/modules/orders";
import { getClientIp } from "@/src/modules/rate-limit";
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
  const auth = await requireAnyActor();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const orderId = Number(id);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return fail("ID pesanan tidak valid", 400);
    }

    const body = await req.json();

    if (auth.user.role === "admin") {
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
        refundAmount: parsed.data.refundAmount,
        restoreStock: parsed.data.restoreStock,
        actor: auth.user,
      });

      await recordAdminAuditLog({
        adminId: auth.user.id,
        adminUsername: auth.user.username,
        action: `order.return.${parsed.data.status}`,
        targetType: "order_return",
        targetId: orderId,
        details: {
          status: parsed.data.status,
          refundAmount: parsed.data.refundAmount ?? null,
          restoreStock: parsed.data.restoreStock ?? false,
        },
        ipAddress: getClientIp(req),
      });

      return ok(updated, "Status pengajuan retur berhasil diperbarui");
    }

    // Customer submits return shipment tracking once return_refund is approved
    const parsedTracking = submitReturnTrackingSchema.safeParse(body);
    if (!parsedTracking.success) {
      return fail(
        parsedTracking.error.issues[0]?.message ??
          "Data resi pengembalian tidak valid",
        400
      );
    }

    const updated = await submitReturnShipment({
      orderId,
      userId: auth.user.id,
      returnCourier: parsedTracking.data.returnCourier,
      returnTrackingNumber: parsedTracking.data.returnTrackingNumber,
    });

    return ok(updated, "Nomor resi pengembalian barang berhasil disimpan");
  } catch (err) {
    return handleApiError(err);
  }
}
