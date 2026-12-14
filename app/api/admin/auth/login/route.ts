import { NextRequest } from "next/server";
import {
  authenticateAdmin,
  loginSchema,
  setAdminSessionCookie,
} from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const admin = await authenticateAdmin(
      parsed.data.identifier,
      parsed.data.password
    );

    await setAdminSessionCookie({ id: admin.id });

    return ok(admin, "Berhasil login sebagai admin");
  } catch (err) {
    return handleApiError(err);
  }
}
