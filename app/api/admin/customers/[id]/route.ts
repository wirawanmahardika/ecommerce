import { NextRequest } from "next/server";
import {
  deleteCustomer,
  requireAdmin,
  updateCustomerRole,
  updateCustomerRoleSchema,
} from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateCustomerRoleSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Role tidak valid", 400);
    }

    const updated = await updateCustomerRole(
      id,
      parsed.data.role,
      auth.user.id
    );
    return ok(updated, "Role customer diperbarui");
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
    const deleted = await deleteCustomer(id, auth.user.id);
    return ok(deleted, "Customer berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
