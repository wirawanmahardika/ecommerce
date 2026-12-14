import { NextRequest } from "next/server";
import {
  authenticateUser,
  loginSchema,
  setSessionCookie,
} from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const user = await authenticateUser(
      parsed.data.identifier,
      parsed.data.password
    );

    await setSessionCookie({
      id: user.id,
      username: user.username,
      role: user.role,
    });

    return ok(user, "Berhasil login");
  } catch (err) {
    return handleApiError(err);
  }
}
