import { getAdminProfileById, getAdminSessionUser } from "@/src/modules/auth";
import { handleApiError, ok } from "@/src/shared/lib/response";

export async function GET() {
  const session = await getAdminSessionUser();
  if (!session) {
    return ok(null, "Belum login sebagai admin");
  }

  try {
    const profile = await getAdminProfileById(session.id);
    return ok(profile);
  } catch (err) {
    return handleApiError(err);
  }
}
