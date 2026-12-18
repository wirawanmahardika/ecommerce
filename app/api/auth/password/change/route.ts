import { NextRequest } from "next/server";
import {
  changePasswordSchema,
  changeUserPassword,
  requireAuth,
  setSessionCookie,
} from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const result = await changeUserPassword(auth.user.id, parsed.data);
    // Semua session lama telah dicabut; terbitkan session baru untuk perangkat ini
    await setSessionCookie({ id: auth.user.id });
    return ok(result, "Password berhasil diubah");
  } catch (err) {
    return handleApiError(err);
  }
}
