import { NextRequest } from "next/server";
import {
  registerUser,
  setSessionCookie,
  signupSchema,
} from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const createdUser = await registerUser(parsed.data);

    await setSessionCookie({
      id: createdUser.id,
      username: createdUser.username,
      role: createdUser.role,
    });

    return ok(createdUser, "Berhasil mendaftar", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
