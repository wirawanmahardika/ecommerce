import { NextRequest } from "next/server";
import { deleteCustomer, requireAdmin } from "@/src/modules/auth";
import { handleApiError, ok } from "@/src/shared/lib/response";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const deleted = await deleteCustomer(id);
    return ok(deleted, "Customer berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
