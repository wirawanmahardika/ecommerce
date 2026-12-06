import { NextRequest } from "next/server";
import { requireAuth } from "@/src/lib/auth";
import {
  fail,
  handleApiError,
  ok,
  okPaginated,
  parsePagination,
} from "@/src/lib/response";
import {
  checkoutSchema,
  orderStatusSchema,
  paymentStatusSchema,
} from "@/src/lib/validators";
import { createOrder, listOrders } from "@/src/services/order.service";

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  try {
    const sp = req.nextUrl.searchParams;
    const pagination = parsePagination(sp, 20, 100);
    const isAdminScope = sp.get("scope") === "all" && auth.user.role === "admin";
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
