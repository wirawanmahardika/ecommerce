import type * as BaileysModule from "@whiskeysockets/baileys";
import type { WASocket } from "@whiskeysockets/baileys";
import type * as QRCodeModule from "qrcode";
import { loadServerPackage } from "@/src/shared/lib/node-require";
import {
  clearSavedAuthState,
  createPostgresAuthState,
  hasSavedWhatsAppSession,
} from "../whatsapp-auth.repository";
import type {
  WhatsAppConnectionStatus,
  WhatsAppStatusSnapshot,
} from "../whatsapp.contract";

interface WhatsAppRuntimeState {
  socket: WASocket | null;
  status: WhatsAppConnectionStatus;
  qrCode: string | null;
  qrDataUrl: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  lastError: string | null;
  updatedAt: Date;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  reconnectAttempts: number;
  manualDisconnect: boolean;
  connectingPromise: Promise<void> | null;
}

const globalForWhatsApp = globalThis as unknown as {
  __tokosediaWaState?: WhatsAppRuntimeState;
};

export function getRuntimeState(): WhatsAppRuntimeState {
  if (!globalForWhatsApp.__tokosediaWaState) {
    globalForWhatsApp.__tokosediaWaState = {
      socket: null,
      status: "disconnected",
      qrCode: null,
      qrDataUrl: null,
      phoneNumber: null,
      pushName: null,
      lastError: null,
      updatedAt: new Date(),
      reconnectTimer: null,
      reconnectAttempts: 0,
      manualDisconnect: false,
      connectingPromise: null,
    };
  }
  return globalForWhatsApp.__tokosediaWaState;
}

function getBaileys(): typeof BaileysModule {
  return loadServerPackage<typeof BaileysModule>("@whiskeysockets/baileys");
}

function getQRCode(): typeof QRCodeModule {
  return loadServerPackage<typeof QRCodeModule>("qrcode");
}

function createSilentLogger() {
  const pino =
    loadServerPackage<(opts?: { level?: string }) => unknown>("pino");
  return pino({ level: "silent" }) as Parameters<
    typeof BaileysModule.makeWASocket
  >[0]["logger"];
}

function extractPhoneFromJid(jid?: string | null): string | null {
  if (!jid) return null;
  const base = jid.split("@")[0] ?? "";
  const numberPart = base.split(":")[0] ?? "";
  const digits = numberPart.replace(/\D/g, "");
  return digits.length >= 8 ? digits : null;
}

function clearReconnectTimer(state: WhatsAppRuntimeState) {
  if (state.reconnectTimer) {
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }
}

function closeSocketQuietly(socket: WASocket | null) {
  if (!socket) return;
  try {
    socket.ws?.close();
  } catch {
    // Abaikan error penutupan socket
  }
}

async function startSocketInternal(): Promise<void> {
  const state = getRuntimeState();
  const baileys = getBaileys();
  const qrcode = getQRCode();
  const logger = createSilentLogger();

  clearReconnectTimer(state);
  closeSocketQuietly(state.socket);
  state.socket = null;
  state.manualDisconnect = false;
  state.status = "connecting";
  state.lastError = null;
  state.updatedAt = new Date();

  const { state: authState, saveCreds } = await createPostgresAuthState();

  let version: [number, number, number] | undefined;
  try {
    const fetched = await baileys.fetchLatestBaileysVersion();
    version = fetched.version;
  } catch {
    // Gunakan versi bawaan Baileys jika fetch versi terbaru gagal
  }

  const sock = baileys.makeWASocket({
    ...(version ? { version } : {}),
    auth: {
      creds: authState.creds,
      keys: baileys.makeCacheableSignalKeyStore(authState.keys, logger),
    },
    logger,
    browser: baileys.Browsers.ubuntu("TokoSedia Admin"),
    syncFullHistory: false,
    markOnlineOnConnect: false,
    generateHighQualityLinkPreview: false,
  });

  state.socket = sock;

  sock.ev.on("creds.update", () => {
    saveCreds().catch((err) => {
      console.error("[WhatsApp] Gagal menyimpan kredensial ke DB:", err);
    });
  });

  sock.ev.on("connection.update", async (update) => {
    // Abaikan event dari socket lama yang sudah diganti
    if (state.socket !== sock) return;

    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        const dataUrl = await qrcode.toDataURL(qr, {
          width: 300,
          margin: 2,
          errorCorrectionLevel: "M",
        });
        state.qrCode = qr;
        state.qrDataUrl = dataUrl;
        state.status = "qr";
        state.lastError = null;
        state.updatedAt = new Date();
      } catch (err) {
        console.error("[WhatsApp] Gagal membuat QR code:", err);
      }
    }

    if (connection === "open") {
      state.status = "connected";
      state.qrCode = null;
      state.qrDataUrl = null;
      state.lastError = null;
      state.reconnectAttempts = 0;
      state.phoneNumber = extractPhoneFromJid(sock.user?.id);
      state.pushName = sock.user?.name ?? null;
      state.updatedAt = new Date();
    }

    if (connection === "close") {
      const errObj = lastDisconnect?.error as
        | { output?: { statusCode?: number }; message?: string }
        | undefined;
      const statusCode = errObj?.output?.statusCode;
      const isLoggedOut =
        statusCode === baileys.DisconnectReason.loggedOut ||
        statusCode === 401;

      state.socket = null;
      state.qrCode = null;
      state.qrDataUrl = null;
      state.updatedAt = new Date();

      if (state.manualDisconnect) {
        state.status = "disconnected";
        state.phoneNumber = null;
        state.pushName = null;
        return;
      }

      if (isLoggedOut) {
        state.status = "disconnected";
        state.phoneNumber = null;
        state.pushName = null;
        state.lastError =
          "Sesi WhatsApp terputus atau dikeluarkan dari perangkat. Silakan scan QR ulang.";
        await clearSavedAuthState().catch(() => {});
        return;
      }

      // Status 515 (restartRequired) normal terjadi tepat setelah scan QR pertama kali.
      const maxAttempts = 5;
      if (state.reconnectAttempts < maxAttempts) {
        state.reconnectAttempts += 1;
        state.status = "connecting";
        state.lastError =
          statusCode === baileys.DisconnectReason.restartRequired
            ? null
            : `Koneksi terputus (kode ${statusCode ?? "unknown"}), menyambungkan ulang...`;
        clearReconnectTimer(state);
        state.reconnectTimer = setTimeout(
          () => {
            connectWhatsApp().catch((err) => {
              const s = getRuntimeState();
              s.status = "disconnected";
              s.lastError =
                err instanceof Error
                  ? err.message
                  : "Gagal menyambungkan ulang";
              s.updatedAt = new Date();
            });
          },
          statusCode === baileys.DisconnectReason.restartRequired ? 1000 : 3000
        );
      } else {
        state.status = "disconnected";
        state.lastError =
          "Gagal menyambung ke WhatsApp setelah beberapa percobaan. Klik Hubungkan untuk mencoba lagi.";
      }
    }
  });
}

/**
 * Mengambil snapshot status koneksi WhatsApp saat ini.
 * Jika status masih disconnected tetapi ada sesi tersimpan di DB (misal pasca restart server),
 * fungsi ini secara otomatis memicu auto-reconnect di background.
 */
export async function getWhatsAppStatus(options?: {
  autoRestore?: boolean;
}): Promise<WhatsAppStatusSnapshot> {
  const state = getRuntimeState();
  const saved = await hasSavedWhatsAppSession();

  if (
    options?.autoRestore !== false &&
    saved &&
    state.status === "disconnected" &&
    !state.manualDisconnect &&
    !state.connectingPromise
  ) {
    connectWhatsApp().catch((err) => {
      console.error("[WhatsApp] Auto-restore sesi gagal:", err);
    });
  }

  return {
    status: state.status,
    qrDataUrl: state.qrDataUrl,
    phoneNumber: state.phoneNumber,
    pushName: state.pushName,
    hasSavedSession: saved,
    lastError: state.lastError,
    updatedAt: state.updatedAt.toISOString(),
  };
}

/**
 * Memulai koneksi WhatsApp. Jika belum ada sesi tersimpan (atau `forceFresh: true`),
 * Baileys akan menghasilkan QR code yang bisa di-scan di halaman Admin.
 */
export async function connectWhatsApp(options?: {
  forceFresh?: boolean;
}): Promise<WhatsAppStatusSnapshot> {
  const state = getRuntimeState();

  if (options?.forceFresh) {
    clearReconnectTimer(state);
    closeSocketQuietly(state.socket);
    state.socket = null;
    state.status = "disconnected";
    state.qrCode = null;
    state.qrDataUrl = null;
    state.phoneNumber = null;
    state.pushName = null;
    state.reconnectAttempts = 0;
    await clearSavedAuthState();
  }

  if (state.status === "connected" && state.socket) {
    return getWhatsAppStatus({ autoRestore: false });
  }

  if (state.connectingPromise) {
    await state.connectingPromise;
    return getWhatsAppStatus({ autoRestore: false });
  }

  if (state.status === "qr" && state.qrDataUrl && state.socket) {
    return getWhatsAppStatus({ autoRestore: false });
  }

  state.connectingPromise = startSocketInternal()
    .catch((err) => {
      state.status = "disconnected";
      state.lastError =
        err instanceof Error
          ? err.message
          : "Gagal menginisialisasi koneksi WhatsApp";
      state.updatedAt = new Date();
    })
    .finally(() => {
      state.connectingPromise = null;
    });

  await state.connectingPromise;
  return getWhatsAppStatus({ autoRestore: false });
}

/**
 * Memutuskan koneksi WhatsApp dan menghapus sesi tersimpan di database.
 */
export async function disconnectWhatsApp(): Promise<WhatsAppStatusSnapshot> {
  const state = getRuntimeState();
  state.manualDisconnect = true;
  clearReconnectTimer(state);

  const sock = state.socket;
  state.socket = null;
  if (sock) {
    try {
      await sock.logout();
    } catch {
      closeSocketQuietly(sock);
    }
  }

  await clearSavedAuthState();

  state.status = "disconnected";
  state.qrCode = null;
  state.qrDataUrl = null;
  state.phoneNumber = null;
  state.pushName = null;
  state.lastError = null;
  state.reconnectAttempts = 0;
  state.updatedAt = new Date();

  return {
    status: state.status,
    qrDataUrl: null,
    phoneNumber: null,
    pushName: null,
    hasSavedSession: false,
    lastError: null,
    updatedAt: state.updatedAt.toISOString(),
  };
}
