import { NextRequest } from "next/server";
import { listAdminAuditLogs } from "@/src/modules/audit";
import { requireAdmin } from "@/src/modules/auth";
import {
  handleApiError,
  okPaginated,
  parsePagination,
} from "@/src/shared/lib/response";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const sp = req.nextUrl.searchParams;
    const pagination = parsePagination(sp, 30, 100);
    const result = await listAdminAuditLogs(
      {
        action: sp.get("action"),
        targetType: sp.get("targetType"),
      },
      pagination
    );

    return okPaginated(result.items, result.meta);
  } catch (err) {
    return handleApiError(err);
  }
}
