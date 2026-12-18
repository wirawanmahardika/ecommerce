import { createHash, randomInt, timingSafeEqual } from "crypto";
import type * as BaileysModule from "@whiskeysockets/baileys";
import type {
  AuthenticationCreds,
  SignalDataTypeMap,
  WASocket,
} from "@whiskeysockets/baileys";
import type * as QRCodeModule from "qrcode";
import { and, desc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";
import {
  assertWhatsAppNumberAvailable,
  markUserWhatsAppVerified,
} from "@/src/modules/auth";
import { getStoreSettings } from "@/src/modules/settings";
import { db } from "@/src/shared/db";
import { loadServerPackage } from "@/src/shared/lib/node-require";
import { AppError } from "@/src/shared/lib/response";
import { whatsappAuthState, whatsappOtps } from "./schema";
import { normalizeWhatsAppPhone } from "./validators";

export type WhatsAppConnectionStatus =
  | "disconnected"
  | "connecting"
  | "qr"
  | "connected";

export interface WhatsAppStatusSnapshot {
  status: WhatsAppConnectionStatus;
  qrDataUrl: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  hasSavedSession: boolean;
  lastError: string | null;
  updatedAt: string;
}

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

function getRuntimeState(): WhatsAppRuntimeState {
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
  const pino = loadServerPackage<(opts?: { level?: string }) => unknown>("pino");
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

async function clearSavedAuthState(): Promise<void> {
  await db.delete(whatsappAuthState);
}

export async function hasSavedWhatsAppSession(): Promise<boolean> {
  const [row] = await db
    .select({ key: whatsappAuthState.key })
    .from(whatsappAuthState)
    .where(eq(whatsappAuthState.key, "creds"))
    .limit(1);
  return Boolean(row);
}

async function createPostgresAuthState() {
  const { BufferJSON, initAuthCreds, proto } = getBaileys();

  const readKey = async (key: string): Promise<unknown | null> => {
    const [row] = await db
      .select({ value: whatsappAuthState.value })
      .from(whatsappAuthState)
      .where(eq(whatsappAuthState.key, key))
      .limit(1);
    if (!row) return null;
    try {
      return JSON.parse(row.value, BufferJSON.reviver);
    } catch {
      return null;
    }
  };

  const writeKey = async (key: string, value: unknown): Promise<void> => {
    const serialized = JSON.stringify(value, BufferJSON.replacer);
    await db
      .insert(whatsappAuthState)
      .values({
        key,
        value: serialized,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: whatsappAuthState.key,
        set: {
          value: serialized,
          updatedAt: new Date(),
        },
      });
  };

  const savedCreds = (await readKey("creds")) as AuthenticationCreds | null;
  const creds: AuthenticationCreds = savedCreds ?? initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async <T extends keyof SignalDataTypeMap>(
          type: T,
          ids: string[]
        ): Promise<{ [id: string]: SignalDataTypeMap[T] }> => {
          const result: { [id: string]: SignalDataTypeMap[T] } = {};
          if (ids.length === 0) return result;

          const compositeKeys = ids.map((id) => `${type}:${id}`);
          const rows = await db
            .select({
              key: whatsappAuthState.key,
              value: whatsappAuthState.value,
            })
            .from(whatsappAuthState)
            .where(inArray(whatsappAuthState.key, compositeKeys));

          const rowMap = new Map(rows.map((r) => [r.key, r.value]));
          for (const id of ids) {
            const raw = rowMap.get(`${type}:${id}`);
            if (!raw) continue;
            try {
              let parsed = JSON.parse(raw, BufferJSON.reviver);
              if (type === "app-state-sync-key" && parsed) {
                parsed = proto.Message.AppStateSyncKeyData.fromObject(parsed);
              }
              result[id] = parsed as SignalDataTypeMap[T];
            } catch {
              // Abaikan entri korup agar tidak memutus koneksi
            }
          }
          return result;
        },
        set: async (data: {
          [category: string]: { [id: string]: unknown };
        }): Promise<void> => {
          const toDelete: string[] = [];
          const toUpsert: Array<{ key: string; value: string; updatedAt: Date }> =
            [];
          const now = new Date();

          for (const category of Object.keys(data)) {
            const entries = data[category];
            if (!entries) continue;
            for (const id of Object.keys(entries)) {
              const val = entries[id];
              const compositeKey = `${category}:${id}`;
              if (val == null) {
                toDelete.push(compositeKey);
              } else {
                toUpsert.push({
                  key: compositeKey,
                  value: JSON.stringify(val, BufferJSON.replacer),
                  updatedAt: now,
                });
              }
            }
          }

          if (toDelete.length > 0) {
            await db
              .delete(whatsappAuthState)
              .where(inArray(whatsappAuthState.key, toDelete));
          }

          for (const item of toUpsert) {
            await db
              .insert(whatsappAuthState)
              .values(item)
              .onConflictDoUpdate({
                target: whatsappAuthState.key,
                set: {
                  value: item.value,
                  updatedAt: item.updatedAt,
                },
              });
          }
        },
      },
    },
    saveCreds: async () => {
      await writeKey("creds", creds);
    },
  };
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
        state.reconnectTimer = setTimeout(() => {
          connectWhatsApp().catch((err) => {
            const s = getRuntimeState();
            s.status = "disconnected";
            s.lastError =
              err instanceof Error ? err.message : "Gagal menyambungkan ulang";
            s.updatedAt = new Date();
          });
        }, statusCode === baileys.DisconnectReason.restartRequired ? 1000 : 3000);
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

const OTP_TTL_MS = 5 * 60 * 1000; // 5 menit
const MAX_OTP_ATTEMPTS = 5;

function hashOtpCode(phoneNumber: string, code: string): string {
  return createHash("sha256")
    .update(`${phoneNumber}:${code}`)
    .digest("hex");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Membuat kode OTP 6 digit untuk validasi nomor WhatsApp pelanggan dan mengirimkannya via WhatsApp.
 */
export async function requestWhatsAppOtp(userId: string, rawPhone: string) {
  const phone = normalizeWhatsAppPhone(rawPhone);
  await assertWhatsAppNumberAvailable(userId, phone);

  const code = String(randomInt(100000, 1000000));
  const codeHash = hashOtpCode(phone, code);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  const [created] = await db.transaction(async (tx) => {
    // Nonaktifkan OTP lama yang belum dipakai milik user ini
    await tx
      .update(whatsappOtps)
      .set({ usedAt: now })
      .where(and(eq(whatsappOtps.userId, userId), isNull(whatsappOtps.usedAt)));

    return tx
      .insert(whatsappOtps)
      .values({
        userId,
        phoneNumber: phone,
        codeHash,
        expiresAt,
      })
      .returning({ id: whatsappOtps.id });
  });

  const store = await getStoreSettings();
  const storeName = store.storeName || "TokoSedia";
  const message = [
    `*${storeName} — Kode Verifikasi WhatsApp*`,
    "",
    `Kode OTP Anda: *${code}*`,
    "",
    "Berlaku selama 5 menit. Jangan bagikan kode ini kepada siapa pun termasuk pihak toko.",
  ].join("\n");

  try {
    await sendWhatsAppMessage(phone, message);
  } catch (err) {
    // Batalkan OTP jika gagal terkirim agar tidak menggantung
    if (created) {
      await db
        .update(whatsappOtps)
        .set({ usedAt: new Date() })
        .where(eq(whatsappOtps.id, created.id))
        .catch(() => {});
    }
    throw err;
  }

  return {
    phoneNumber: phone,
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
  };
}

/**
 * Memverifikasi kode OTP 6 digit dan menandai nomor WhatsApp pengguna sebagai terverifikasi.
 */
export async function verifyWhatsAppOtp(
  userId: string,
  rawPhone: string,
  code: string
) {
  const phone = normalizeWhatsAppPhone(rawPhone);
  const now = new Date();

  const [otp] = await db
    .select()
    .from(whatsappOtps)
    .where(
      and(
        eq(whatsappOtps.userId, userId),
        eq(whatsappOtps.phoneNumber, phone),
        isNull(whatsappOtps.usedAt),
        gt(whatsappOtps.expiresAt, now)
      )
    )
    .orderBy(desc(whatsappOtps.createdAt))
    .limit(1);

  if (!otp) {
    throw new AppError(
      "Kode OTP tidak valid atau sudah kedaluwarsa. Silakan minta kode baru.",
      400
    );
  }

  if (otp.attempts >= MAX_OTP_ATTEMPTS) {
    await db
      .update(whatsappOtps)
      .set({ usedAt: now })
      .where(eq(whatsappOtps.id, otp.id));
    throw new AppError(
      "Terlalu banyak percobaan salah. Silakan minta kode OTP baru.",
      400
    );
  }

  const candidateHash = hashOtpCode(phone, code.trim());
  if (!timingSafeHexEqual(candidateHash, otp.codeHash)) {
    const nextAttempts = otp.attempts + 1;
    await db
      .update(whatsappOtps)
      .set({
        attempts: nextAttempts,
        ...(nextAttempts >= MAX_OTP_ATTEMPTS ? { usedAt: now } : {}),
      })
      .where(eq(whatsappOtps.id, otp.id));

    const remaining = MAX_OTP_ATTEMPTS - nextAttempts;
    throw new AppError(
      remaining > 0
        ? `Kode OTP tidak sesuai. Sisa percobaan: ${remaining}.`
        : "Kode OTP tidak sesuai dan batas percobaan habis. Silakan minta kode baru.",
      400
    );
  }

  const updated = await db.transaction(async (tx) => {
    const [consumed] = await tx
      .update(whatsappOtps)
      .set({ usedAt: now })
      .where(and(eq(whatsappOtps.id, otp.id), isNull(whatsappOtps.usedAt)))
      .returning({ id: whatsappOtps.id });

    if (!consumed) {
      throw new AppError("Kode OTP sudah digunakan", 400);
    }

    return markUserWhatsAppVerified(userId, phone, tx);
  });

  return updated;
}

/**
 * Menghapus record OTP WhatsApp yang sudah kedaluwarsa atau telah dipakai > 24 jam lalu.
 */
export async function cleanupExpiredWhatsAppOtps(): Promise<number> {
  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const deleted = await db
    .delete(whatsappOtps)
    .where(
      or(lt(whatsappOtps.expiresAt, now), lt(whatsappOtps.usedAt, oneDayAgo))
    )
    .returning({ id: whatsappOtps.id });

  return deleted.length;
}
