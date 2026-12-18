import { NextRequest } from "next/server";
import { recordAdminAuditLog } from "@/src/modules/audit";
import {
  authenticateAdmin,
  loginSchema,
  setAdminSessionCookie,
} from "@/src/modules/auth";
import { checkRateLimits, getClientIp } from "@/src/modules/rate-limit";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const ip = getClientIp(req);
    const limited = await checkRateLimits([
      {
        scope: "adm_login_ip",
        identifier: ip,
        limit: 15,
        windowSeconds: 15 * 60,
      },
      {
        scope: "adm_login_id",
        identifier: `${ip}:${parsed.data.identifier}`,
        limit: 5,
        windowSeconds: 15 * 60,
      },
    ]);
    if (limited) return limited;

    const admin = await authenticateAdmin(
      parsed.data.identifier,
      parsed.data.password
    );

    await setAdminSessionCookie({ id: admin.id });
    await recordAdminAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: "admin.login",
      targetType: "admin",
      targetId: admin.id,
      ipAddress: ip,
    });

    return ok(admin, "Berhasil login sebagai admin");
  } catch (err) {
    return handleApiError(err);
  }
}
