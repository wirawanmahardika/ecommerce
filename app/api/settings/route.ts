import { NextRequest } from "next/server";
import { recordAdminAuditLog } from "@/src/modules/audit";
import { requireAdmin } from "@/src/modules/auth";
import { getClientIp } from "@/src/modules/rate-limit";
import {
  getStoreSettings,
  updateStoreSettings,
  updateStoreSettingsSchema,
} from "@/src/modules/settings";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET() {
  try {
    const settings = await getStoreSettings();
    return ok(settings);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) return auth.error;

    const body = await req.json();
    const parsed = updateStoreSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return fail(
        parsed.error.issues[0]?.message ?? "Data pengaturan toko tidak valid",
        400
      );
    }

    const updated = await updateStoreSettings(parsed.data);
    await recordAdminAuditLog({
      adminId: auth.user.id,
      adminUsername: auth.user.username,
      action: "settings.update",
      targetType: "store_settings",
      targetId: 1,
      details: {
        storeName: updated.storeName,
        paymentExpiryHours: updated.paymentExpiryHours,
        autoCompleteDays: updated.autoCompleteDays,
        returnWindowDays: updated.returnWindowDays,
      },
      ipAddress: getClientIp(req),
    });
    return ok(updated, "Pengaturan toko berhasil disimpan");
  } catch (err) {
    return handleApiError(err);
  }
}
