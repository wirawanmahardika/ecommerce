import { NextRequest } from "next/server";
import { verifyEmailSchema, verifyUserEmail } from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifyEmailSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Token tidak valid", 400);
    }

    const result = await verifyUserEmail(parsed.data.token);
    return ok(result, "Alamat email Anda berhasil diverifikasi!");
  } catch (err) {
    return handleApiError(err);
  }
}
