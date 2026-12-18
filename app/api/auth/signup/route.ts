import { NextRequest } from "next/server";
import {
  registerUser,
  setSessionCookie,
  signupSchema,
} from "@/src/modules/auth";
import { checkRateLimits, getClientIp } from "@/src/modules/rate-limit";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  try {
    const limited = await checkRateLimits([
      {
        scope: "signup_ip",
        identifier: getClientIp(req),
        limit: 10,
        windowSeconds: 60 * 60,
      },
    ]);
    if (limited) return limited;

    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const createdUser = await registerUser(parsed.data);

    await setSessionCookie({ id: createdUser.id });

    return ok(createdUser, "Berhasil mendaftar", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
