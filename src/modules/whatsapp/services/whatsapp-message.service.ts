import { AppError } from "@/src/shared/lib/response";
import { normalizeWhatsAppPhone } from "../validators";
import { hasSavedWhatsAppSession } from "../whatsapp-auth.repository";
import {
  connectWhatsApp,
  getRuntimeState,
} from "./whatsapp-connection.service";

async function waitUntilConnected(timeoutMs = 5000): Promise<boolean> {
  const state = getRuntimeState();
  if (state.status === "connected" && state.socket) return true;

  const saved = await hasSavedWhatsAppSession();
  if (!saved) return false;

  if (state.status === "disconnected" && !state.connectingPromise) {
    state.manualDisconnect = false;
    connectWhatsApp().catch(() => {});
  }

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (state.status === "connected" && state.socket) return true;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return state.status === "connected" && Boolean(state.socket);
}

/**
 * Mengirim pesan teks melalui koneksi WhatsApp yang tersambung di Admin.
 */
export async function sendWhatsAppMessage(rawPhone: string, text: string) {
  const phone = normalizeWhatsAppPhone(rawPhone);
  const ready = await waitUntilConnected(5000);
  const state = getRuntimeState();

  if (!ready || !state.socket) {
    throw new AppError(
      "Layanan WhatsApp belum terhubung. Silakan hubungi admin untuk menghubungkan WhatsApp.",
      503
    );
  }

  const jid = `${phone}@s.whatsapp.net`;
  let targetJid = jid;

  try {
    const check = await state.socket.onWhatsApp(jid);
    const matched = check?.[0];
    if (!matched?.exists) {
      throw new AppError(
        "Nomor tersebut tidak terdaftar di WhatsApp. Periksa kembali nomor Anda.",
        400
      );
    }
    targetJid = matched.jid;
  } catch (err) {
    if (err instanceof AppError) throw err;
    // Jika pengecekan onWhatsApp gagal sementara, tetap lanjutkan dengan jid standar
  }

  try {
    await state.socket.sendMessage(targetJid, { text });
  } catch (err) {
    console.error("[WhatsApp] Gagal mengirim pesan:", err);
    throw new AppError(
      "Gagal mengirim pesan WhatsApp. Pastikan koneksi WhatsApp admin masih aktif.",
      502
    );
  }

  return {
    phoneNumber: phone,
    sent: true,
  };
}
