import { NextRequest } from "next/server";
import { requireAuth } from "@/src/modules/auth";
import { checkRateLimits, getClientIp } from "@/src/modules/rate-limit";
import {
  requestWhatsAppOtp,
  sendWhatsAppOtpSchema,
} from "@/src/modules/whatsapp";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = sendWhatsAppOtpSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Nomor WhatsApp tidak valid",
        400
      );
    }

    const ip = getClientIp(req);
    const phone = parsed.data.phoneNumber;

    const limited = await checkRateLimits([
      {
        scope: "wa-otp-send:user",
        identifier: auth.user.id,
        limit: 3,
        windowSeconds: 15 * 60,
      },
      {
        scope: "wa-otp-send:phone",
        identifier: phone,
        limit: 5,
        windowSeconds: 60 * 60,
      },
      {
        scope: "wa-otp-send:ip",
        identifier: ip,
        limit: 10,
        windowSeconds: 60 * 60,
      },
    ]);
    if (limited) return limited;

    const result = await requestWhatsAppOtp(auth.user.id, phone);
    return ok(
      result,
      "Kode OTP berhasil dikirim ke WhatsApp Anda. Berlaku selama 5 menit."
    );
  } catch (err) {
    return handleApiError(err);
  }
}
