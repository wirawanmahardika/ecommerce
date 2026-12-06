import { NextRequest } from "next/server";
import { requireAdmin } from "@/src/lib/auth";
import {
  fail,
  handleApiError,
  ok,
  okPaginated,
  parsePagination,
} from "@/src/lib/response";
import { voucherSchema } from "@/src/lib/validators";
import { createVoucher, listVouchers } from "@/src/services/voucher.service";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const pagination = parsePagination(req.nextUrl.searchParams, 20, 100);
    const { items, meta } = await listVouchers(pagination);
    return okPaginated(items, meta);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = voucherSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const created = await createVoucher(parsed.data);
    return ok(created, "Voucher berhasil dibuat", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
