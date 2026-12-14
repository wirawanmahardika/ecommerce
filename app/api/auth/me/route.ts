import { NextRequest } from "next/server";
import {
  getSessionUser,
  getUserProfileById,
  requireAuth,
  setSessionCookie,
  updateProfileSchema,
  updateUserProfile,
} from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return ok(null, "Belum login");
  }

  try {
    const profile = await getUserProfileById(session.id);
    return ok(profile);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const updated = await updateUserProfile(auth.user.id, parsed.data);

    await setSessionCookie({
      id: updated.id,
      username: updated.username,
      role: updated.role,
    });

    return ok(updated, "Profil berhasil diperbarui");
  } catch (err) {
    return handleApiError(err);
  }
}
