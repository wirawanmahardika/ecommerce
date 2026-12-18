import { NextRequest } from "next/server";
import { requireAdmin } from "@/src/modules/auth";
import {
  deleteVoucher,
  updateVoucher,
  updateVoucherSchema,
} from "@/src/modules/vouchers";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const voucherId = parseInt(id, 10);
    if (Number.isNaN(voucherId)) {
      return fail("ID voucher tidak valid", 400);
    }

    const body = await req.json();
    const parsed = updateVoucherSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const updated = await updateVoucher(voucherId, parsed.data);
    return ok(updated, "Voucher berhasil diperbarui");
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
    const voucherId = parseInt(id, 10);
    if (Number.isNaN(voucherId)) {
      return fail("ID voucher tidak valid", 400);
    }

    const deleted = await deleteVoucher(voucherId);
    return ok(deleted, "Voucher berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
