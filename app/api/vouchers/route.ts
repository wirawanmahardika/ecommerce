import { NextRequest } from "next/server";
import { recordAdminAuditLog } from "@/src/modules/audit";
import { requireAdmin } from "@/src/modules/auth";
import { getClientIp } from "@/src/modules/rate-limit";
import {
  createVoucher,
  listVouchers,
  voucherSchema,
} from "@/src/modules/vouchers";
import {
  fail,
  handleApiError,
  ok,
  okPaginated,
  parsePagination,
} from "@/src/shared/lib/response";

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
    await recordAdminAuditLog({
      adminId: auth.user.id,
      adminUsername: auth.user.username,
      action: "voucher.create",
      targetType: "voucher",
      targetId: created.id,
      details: { code: created.code, discountType: created.discountType },
      ipAddress: getClientIp(req),
    });
    return ok(created, "Voucher berhasil dibuat", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
