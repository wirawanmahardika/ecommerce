import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/src/modules/auth";
import {
  listNotificationsForAdmin,
  listNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationReadSchema,
} from "@/src/modules/notifications";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET(req: NextRequest) {
  const isAdminScope = req.nextUrl.searchParams.get("scope") === "admin";
  const auth = isAdminScope ? await requireAdmin() : await requireAuth();
  if (auth.error) return auth.error;

  try {
    const limitParam = Number(req.nextUrl.searchParams.get("limit") ?? 20);
    const limit = Number.isFinite(limitParam) ? limitParam : 20;

    const data = isAdminScope
      ? await listNotificationsForAdmin(limit)
      : await listNotificationsForUser(auth.user.id, limit);

    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  const isAdminScope = req.nextUrl.searchParams.get("scope") === "admin";
  const auth = isAdminScope ? await requireAdmin() : await requireAuth();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = markNotificationReadSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Permintaan tidak valid",
        400
      );
    }

    if (parsed.data.markAll) {
      const result = await markAllNotificationsRead({
        userId: auth.user.id,
        isAdmin: isAdminScope,
      });
      return ok(result, "Semua notifikasi ditandai terbaca");
    }

    const updated = await markNotificationRead({
      notificationId: parsed.data.id!,
      userId: auth.user.id,
      isAdmin: isAdminScope,
    });
    return ok(updated, "Notifikasi ditandai terbaca");
  } catch (err) {
    return handleApiError(err);
  }
}
