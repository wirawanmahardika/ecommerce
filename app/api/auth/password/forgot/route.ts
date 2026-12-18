import { NextRequest } from "next/server";
import { forgotPasswordSchema, requestPasswordReset } from "@/src/modules/auth";
import { checkRateLimits, getClientIp } from "@/src/modules/rate-limit";
import { getAppBaseUrl } from "@/src/shared/lib/env";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Email tidak valid", 400);
    }

    const limited = await checkRateLimits([
      {
        scope: "forgot_ip",
        identifier: getClientIp(req),
        limit: 10,
        windowSeconds: 60 * 60,
      },
      {
        scope: "forgot_email",
        identifier: parsed.data.email,
        limit: 3,
        windowSeconds: 60 * 60,
      },
    ]);
    if (limited) return limited;

    const origin = getAppBaseUrl(req.nextUrl.origin);
    const result = await requestPasswordReset(parsed.data.email, origin);

    return ok(
      result,
      "Jika email terdaftar, instruksi reset password telah dikirim."
    );
  } catch (err) {
    return handleApiError(err);
  }
}
