import { NextRequest } from "next/server";
import {
  authenticateUser,
  loginSchema,
  setSessionCookie,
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
        scope: "login_ip",
        identifier: ip,
        limit: 20,
        windowSeconds: 15 * 60,
      },
      {
        scope: "login_id",
        identifier: `${ip}:${parsed.data.identifier}`,
        limit: 8,
        windowSeconds: 15 * 60,
      },
    ]);
    if (limited) return limited;

    const user = await authenticateUser(
      parsed.data.identifier,
      parsed.data.password
    );

    await setSessionCookie({ id: user.id });

    return ok(user, "Berhasil login");
  } catch (err) {
    return handleApiError(err);
  }
}
