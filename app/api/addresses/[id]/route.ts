import { NextRequest } from "next/server";
import { requireAuth } from "@/src/lib/auth";
import { fail, handleApiError, ok } from "@/src/lib/response";
import { addressSchema } from "@/src/lib/validators";
import {
  deleteUserAddress,
  updateUserAddress,
} from "@/src/services/address.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const addressId = parseInt(id, 10);
    if (Number.isNaN(addressId)) {
      return fail("ID alamat tidak valid", 400);
    }

    const body = await req.json();
    const parsed = addressSchema.partial().safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const updated = await updateUserAddress(
      auth.user.id,
      addressId,
      parsed.data
    );
    return ok(updated, "Alamat berhasil diperbarui");
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const addressId = parseInt(id, 10);
    if (Number.isNaN(addressId)) {
      return fail("ID alamat tidak valid", 400);
    }

    const deleted = await deleteUserAddress(auth.user.id, addressId);
    return ok(deleted, "Alamat berhasil dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
