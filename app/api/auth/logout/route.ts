import { clearSessionCookie } from "@/src/modules/auth";
import { ok } from "@/src/shared/lib/response";

export async function POST() {
  await clearSessionCookie();
  return ok(null, "Berhasil logout");
}
