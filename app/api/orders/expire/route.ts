import { requireAdmin } from "@/src/modules/auth";
import {
  autoCompleteDeliveredOrders,
  expireOverdueOrders,
} from "@/src/modules/orders";
import { handleApiError, ok } from "@/src/shared/lib/response";

export async function POST() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const [expired, autoCompleted] = await Promise.all([
      expireOverdueOrders(),
      autoCompleteDeliveredOrders(),
    ]);

    const parts: string[] = [];
    if (expired.expiredCount > 0) {
      parts.push(`${expired.expiredCount} pesanan kedaluwarsa dibatalkan`);
    }
    if (autoCompleted.completedCount > 0) {
      parts.push(
        `${autoCompleted.completedCount} pesanan tiba diselesaikan otomatis`
      );
    }

    const message =
      parts.length > 0
        ? parts.join(" • ")
        : "Tidak ada pesanan kedaluwarsa atau yang perlu diselesaikan otomatis";

    return ok(
      {
        ...expired,
        ...autoCompleted,
      },
      message
    );
  } catch (err) {
    return handleApiError(err);
  }
}
