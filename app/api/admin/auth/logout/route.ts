import { clearAdminSessionCookie } from "@/src/modules/auth";
import { ok } from "@/src/shared/lib/response";

export async function POST() {
  await clearAdminSessionCookie();
  return ok(null, "Berhasil logout dari admin panel");
}
