import { NextRequest } from "next/server";
import { forgotPasswordSchema, requestPasswordReset } from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Email tidak valid", 400);
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || req.nextUrl.origin;
    const result = await requestPasswordReset(parsed.data.email, origin);

    return ok(
      result,
      "Jika email terdaftar, instruksi reset password telah dikirim."
    );
  } catch (err) {
    return handleApiError(err);
  }
}
