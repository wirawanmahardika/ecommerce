import { NextRequest } from "next/server";
import { listCustomers, requireAdmin } from "@/src/modules/auth";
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
    const pagination = parsePagination(sp, 20, 100);
    const { items, meta } = await listCustomers(
      { q: sp.get("q")?.trim(), role: sp.get("role") },
      pagination
    );
    return okPaginated(items, meta);
  } catch (err) {
    return handleApiError(err);
  }
}
