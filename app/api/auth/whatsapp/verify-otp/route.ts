import { NextRequest } from "next/server";
import { requireAuth } from "@/src/modules/auth";
import { checkRateLimits, getClientIp } from "@/src/modules/rate-limit";
import {
  verifyWhatsAppOtp,
  verifyWhatsAppOtpSchema,
} from "@/src/modules/whatsapp";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = verifyWhatsAppOtpSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Data verifikasi tidak valid",
        400
      );
    }

    const ip = getClientIp(req);
    const limited = await checkRateLimits([
      {
        scope: "wa-otp-verify:user",
        identifier: auth.user.id,
        limit: 10,
        windowSeconds: 15 * 60,
      },
      {
        scope: "wa-otp-verify:ip",
        identifier: ip,
        limit: 20,
        windowSeconds: 15 * 60,
      },
    ]);
    if (limited) return limited;

    const updated = await verifyWhatsAppOtp(
      auth.user.id,
      parsed.data.phoneNumber,
      parsed.data.code
    );

    return ok(updated, "Nomor WhatsApp berhasil diverifikasi");
  } catch (err) {
    return handleApiError(err);
  }
}
