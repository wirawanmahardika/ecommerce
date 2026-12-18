import { requireAdmin } from "@/src/modules/auth";
import { expireOverdueOrders } from "@/src/modules/orders";
import { handleApiError, ok } from "@/src/shared/lib/response";

export async function POST() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const result = await expireOverdueOrders();
    const message =
      result.expiredCount > 0
        ? `${result.expiredCount} pesanan melewati batas waktu pembayaran berhasil dibatalkan otomatis`
        : "Tidak ada pesanan yang melewati batas waktu pembayaran";

    return ok(result, message);
  } catch (err) {
    return handleApiError(err);
  }
}
