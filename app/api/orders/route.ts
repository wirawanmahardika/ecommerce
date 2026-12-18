import { NextRequest } from "next/server";
import { requireAdmin, requireAuth } from "@/src/modules/auth";
import {
  checkoutSchema,
  createOrder,
  listOrders,
  orderStatusSchema,
  paymentStatusSchema,
} from "@/src/modules/orders";
import { checkRateLimits } from "@/src/modules/rate-limit";
import {
  fail,
  handleApiError,
  ok,
  okPaginated,
  parsePagination,
} from "@/src/shared/lib/response";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const isAdminScope = sp.get("scope") === "all";
  const auth = isAdminScope ? await requireAdmin() : await requireAuth();
  if (auth.error) return auth.error;

  try {
    const pagination = parsePagination(sp, 20, 100);
    const statusParam = sp.get("status");
    const parsedStatus = statusParam
      ? orderStatusSchema.safeParse(statusParam)
      : null;
    const paymentStatusParam = sp.get("paymentStatus");
    const parsedPaymentStatus = paymentStatusParam
      ? paymentStatusSchema.safeParse(paymentStatusParam)
      : null;

    const { items, meta } = await listOrders(
      {
        userId: auth.user.id,
        isAdminScope,
        status: parsedStatus?.success ? parsedStatus.data : undefined,
        paymentStatus: parsedPaymentStatus?.success
          ? parsedPaymentStatus.data
          : undefined,
        includeArchived: isAdminScope && sp.get("includeArchived") === "true",
      },
      pagination
    );

    return okPaginated(items, meta);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const limited = await checkRateLimits([
      {
        scope: "order_create",
        identifier: auth.user.id,
        limit: 10,
        windowSeconds: 10 * 60,
      },
    ]);
    if (limited) return limited;

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const order = await createOrder(auth.user.id, parsed.data);
    return ok(order, "Pesanan berhasil dibuat", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
