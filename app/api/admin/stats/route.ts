import { getAdminDashboardStats } from "@/src/modules/admin-analytics";
import { requireAdmin } from "@/src/modules/auth";
import { handleApiError, ok } from "@/src/shared/lib/response";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const stats = await getAdminDashboardStats();
    return ok(stats);
  } catch (err) {
    return handleApiError(err);
  }
}
