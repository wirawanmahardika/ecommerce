import { NextRequest } from "next/server";
import { recordAdminAuditLog } from "@/src/modules/audit";
import { deleteCustomer, requireAdmin } from "@/src/modules/auth";
import { getClientIp } from "@/src/modules/rate-limit";
import { handleApiError, ok } from "@/src/shared/lib/response";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const deleted = await deleteCustomer(id);
    await recordAdminAuditLog({
      adminId: auth.user.id,
      adminUsername: auth.user.username,
      action: "customer.delete",
      targetType: "customer",
      targetId: id,
      ipAddress: getClientIp(req),
    });
    return ok(deleted, "Customer berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
