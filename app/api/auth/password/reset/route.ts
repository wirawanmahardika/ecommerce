import { NextRequest } from "next/server";
import { resetPasswordSchema, resetUserPassword } from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const result = await resetUserPassword(
      parsed.data.token,
      parsed.data.newPassword
    );
    return ok(result, "Password berhasil diatur ulang. Silakan login kembali.");
  } catch (err) {
    return handleApiError(err);
  }
}
