import { z } from "zod";
import {
  isValidWhatsAppPhone,
  normalizeWhatsAppPhone,
} from "@/src/shared/lib/phone";

export { normalizeWhatsAppPhone };

const phoneNumberField = z
  .string()
  .trim()
  .min(9, "Nomor WhatsApp minimal 9 digit")
  .max(20, "Nomor WhatsApp maksimal 20 karakter")
  .transform(normalizeWhatsAppPhone)
  .refine(
    isValidWhatsAppPhone,
    "Format nomor WhatsApp tidak valid (contoh: 081234567890 atau 6281234567890)"
  );

export const sendWhatsAppOtpSchema = z.object({
  phoneNumber: phoneNumberField,
});

export const verifyWhatsAppOtpSchema = z.object({
  phoneNumber: phoneNumberField,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Kode OTP harus berupa 6 digit angka"),
});

export const adminWhatsAppActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("connect"),
    forceFresh: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("test"),
    phoneNumber: phoneNumberField,
    message: z
      .string()
      .trim()
      .min(1, "Pesan uji tidak boleh kosong")
      .max(500, "Pesan uji maksimal 500 karakter")
      .optional(),
  }),
]);
