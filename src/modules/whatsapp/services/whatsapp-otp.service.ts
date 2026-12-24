import { createHash, randomInt, timingSafeEqual } from "crypto";
import { and, desc, eq, gt, isNull, lt, or } from "drizzle-orm";
import {
  assertWhatsAppNumberAvailable,
  markUserWhatsAppVerified,
} from "@/src/modules/auth";
import { getStoreSettings } from "@/src/modules/settings";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { whatsappOtps } from "../schema";
import { normalizeWhatsAppPhone } from "../validators";
import { sendWhatsAppMessage } from "./whatsapp-message.service";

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
