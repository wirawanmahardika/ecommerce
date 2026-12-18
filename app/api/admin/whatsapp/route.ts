import { NextRequest } from "next/server";
import { recordAdminAuditLog } from "@/src/modules/audit";
import { requireAdmin } from "@/src/modules/auth";
import { getClientIp } from "@/src/modules/rate-limit";
import {
  adminWhatsAppActionSchema,
  connectWhatsApp,
  disconnectWhatsApp,
  getWhatsAppStatus,
  sendWhatsAppMessage,
} from "@/src/modules/whatsapp";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const status = await getWhatsAppStatus();
    return ok(status);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await req.json().catch(() => ({ action: "connect" }));
    const parsed = adminWhatsAppActionSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Permintaan tidak valid", 400);
    }

    const ipAddress = getClientIp(req);

    if (parsed.data.action === "connect") {
      const status = await connectWhatsApp({
        forceFresh: parsed.data.forceFresh,
      });
      await recordAdminAuditLog({
        adminId: auth.user.id,
        adminUsername: auth.user.username,
        action: parsed.data.forceFresh
          ? "whatsapp.reconnect_fresh"
          : "whatsapp.connect",
        targetType: "whatsapp",
        details: { status: status.status },
        ipAddress,
      });
      return ok(status, "Inisialisasi koneksi WhatsApp dimulai");
    }

    const messageText =
      parsed.data.message ??
      "Halo! Ini adalah pesan uji dari konsol admin TokoSedia. Koneksi WhatsApp OTP Anda berjalan normal.";

    const sent = await sendWhatsAppMessage(parsed.data.phoneNumber, messageText);
    await recordAdminAuditLog({
      adminId: auth.user.id,
      adminUsername: auth.user.username,
      action: "whatsapp.send_test",
      targetType: "whatsapp",
      targetId: sent.phoneNumber,
      details: { phoneNumber: sent.phoneNumber },
      ipAddress,
    });

    return ok(sent, `Pesan uji berhasil dikirim ke ${sent.phoneNumber}`);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const status = await disconnectWhatsApp();
    await recordAdminAuditLog({
      adminId: auth.user.id,
      adminUsername: auth.user.username,
      action: "whatsapp.disconnect",
      targetType: "whatsapp",
      ipAddress: getClientIp(req),
    });
    return ok(status, "Koneksi WhatsApp berhasil diputuskan dan sesi dihapus");
  } catch (err) {
    return handleApiError(err);
  }
}
