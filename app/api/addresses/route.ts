import { NextRequest } from "next/server";
import {
  addressSchema,
  createUserAddress,
  listUserAddresses,
} from "@/src/modules/addresses";
import { requireAuth } from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET() {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const rows = await listUserAddresses(auth.user.id);
    return ok(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = addressSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const created = await createUserAddress(auth.user.id, parsed.data);
    return ok(created, "Alamat berhasil disimpan", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
