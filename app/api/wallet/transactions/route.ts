import { NextRequest } from "next/server";
import { requireAuth } from "@/src/lib/auth";
import { handleApiError, okPaginated, parsePagination } from "@/src/lib/response";
import { listWalletTransactions } from "@/src/services/wallet.service";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const pagination = parsePagination(req.nextUrl.searchParams, 20, 100);
    const { items, meta } = await listWalletTransactions(
      auth.user.id,
      pagination
    );
    return okPaginated(items, meta);
  } catch (err) {
    return handleApiError(err);
  }
}
