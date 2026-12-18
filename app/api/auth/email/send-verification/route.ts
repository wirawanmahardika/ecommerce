import { NextRequest } from "next/server";
import { requestEmailVerification, requireAuth } from "@/src/modules/auth";
import { checkRateLimits, getClientIp } from "@/src/modules/rate-limit";
import { getAppBaseUrl } from "@/src/shared/lib/env";
import { handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const limited = await checkRateLimits([
      {
        scope: "verify_user",
        identifier: auth.user.id,
        limit: 3,
        windowSeconds: 60 * 60,
      },
      {
        scope: "verify_ip",
        identifier: getClientIp(req),
        limit: 10,
        windowSeconds: 60 * 60,
      },
    ]);
    if (limited) return limited;

    const origin = getAppBaseUrl(req.nextUrl.origin);
    const result = await requestEmailVerification(auth.user.id, origin);
    return ok(
      result,
      result.emailDelivered
        ? "Tautan verifikasi email telah dikirim ke inbox Anda."
        : "Tautan verifikasi email berhasil dibuat."
    );
  } catch (err) {
    return handleApiError(err);
  }
}
