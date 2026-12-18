import { timingSafeEqual } from "crypto";
import { NextRequest } from "next/server";
import { cleanupExpiredSessionsAndTokens } from "@/src/modules/auth";
import {
  autoCompleteDeliveredOrders,
  expireOverdueOrders,
} from "@/src/modules/orders";
import { cleanupExpiredRateLimits } from "@/src/modules/rate-limit";
import { cleanupExpiredWhatsAppOtps } from "@/src/modules/whatsapp";
import { getServerEnv } from "@/src/shared/lib/env";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

function verifyBearerSecret(
  authHeader: string | null,
  expectedSecret: string
): boolean {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.slice("Bearer ".length).trim();
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(expectedSecret, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Endpoint pemeliharaan terjadwal (dipanggil oleh cron server / platform).
 * Wajib mengirimkan header `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(req: NextRequest) {
  try {
    const { CRON_SECRET } = getServerEnv();
    if (!CRON_SECRET) {
      return fail("CRON_SECRET belum dikonfigurasi di server", 503);
    }

    if (!verifyBearerSecret(req.headers.get("authorization"), CRON_SECRET)) {
      return fail("Tidak memiliki izin menjalankan maintenance", 401);
    }

    const [
      expiredOrders,
      autoCompletedOrders,
      rateLimitsDeleted,
      authCleanup,
      whatsappOtpsDeleted,
    ] = await Promise.all([
      expireOverdueOrders(),
      autoCompleteDeliveredOrders(),
      cleanupExpiredRateLimits(),
      cleanupExpiredSessionsAndTokens(),
      cleanupExpiredWhatsAppOtps(),
    ]);

    return ok(
      {
        expiredOrdersCount: expiredOrders.expiredCount,
        autoCompletedOrdersCount: autoCompletedOrders.completedCount,
        rateLimitsDeleted,
        whatsappOtpsDeleted,
        ...authCleanup,
      },
      "Maintenance terjadwal selesai"
    );
  } catch (err) {
    return handleApiError(err);
  }
}
