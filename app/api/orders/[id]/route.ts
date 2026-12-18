import { NextRequest } from "next/server";
import { recordAdminAuditLog } from "@/src/modules/audit";
import { requireAdmin, requireAnyActor } from "@/src/modules/auth";
import {
  archiveOrder,
  getOrderDetailForActor,
  updateOrderStatus,
  updateOrderStatusSchema,
} from "@/src/modules/orders";
import { getClientIp } from "@/src/modules/rate-limit";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAnyActor();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const orderId = parseInt(id, 10);
    if (Number.isNaN(orderId)) {
      return fail("ID pesanan tidak valid", 400);
    }

    const order = await getOrderDetailForActor(orderId, auth.user);
    return ok(order);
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

    if (auth.user.role === "admin") {
      await recordAdminAuditLog({
        adminId: auth.user.id,
        adminUsername: auth.user.username,
        action: "order.status.update",
        targetType: "order",
        targetId: orderId,
        details: {
          status: parsed.data.status,
          courier: parsed.data.courier ?? null,
          trackingNumber: parsed.data.trackingNumber ?? null,
        },
        ipAddress: getClientIp(req),
      });
    }

    return ok(updated, `Status pesanan diubah ke ${parsed.data.status}`);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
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

    const archived = await archiveOrder(orderId);
    await recordAdminAuditLog({
      adminId: auth.user.id,
      adminUsername: auth.user.username,
      action: archived.isArchived ? "order.archive" : "order.unarchive",
      targetType: "order",
      targetId: orderId,
      ipAddress: getClientIp(req),
    });
    return ok(
      archived,
      archived.isArchived
        ? "Pesanan berhasil diarsipkan"
        : "Pesanan berhasil dipulihkan dari arsip"
    );
  } catch (err) {
    return handleApiError(err);
  }
}
