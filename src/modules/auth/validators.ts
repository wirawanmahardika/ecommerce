import { z } from "zod";
import {
  isValidWhatsAppPhone,
  normalizeWhatsAppPhone,
} from "@/src/shared/lib/phone";

const whatsappNumberSchema = z
  .string()
  .trim()
  .min(9, "Nomor WhatsApp minimal 9 digit")
  .max(20, "Nomor WhatsApp maksimal 20 karakter")
  .transform(normalizeWhatsAppPhone)
  .refine(
    isValidWhatsAppPhone,
    "Format nomor WhatsApp tidak valid (contoh: 081234567890 atau 6281234567890)"
  );

const strongPasswordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(128, "Password maksimal 128 karakter")
  .regex(/[A-Z]/, "Password harus mengandung minimal 1 huruf besar")
  .regex(/[0-9]/, "Password harus mengandung minimal 1 angka");

export const signupSchema = z.object({
  fullname: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(255, "Nama lengkap maksimal 255 karakter"),
  username: z
    .string()
    .trim()
    .min(4, "Username minimal 4 karakter")
    .max(50, "Username maksimal 50 karakter")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username hanya boleh huruf, angka, dan underscore"
    ),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid")
    .max(255, "Email maksimal 255 karakter"),
  whatsappNumber: whatsappNumberSchema,
  password: strongPasswordSchema,
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Username, email, atau nomor WhatsApp wajib diisi")
    .max(255, "Identifier maksimal 255 karakter"),
  password: z
    .string()
    .min(1, "Password wajib diisi")
    .max(128, "Password maksimal 128 karakter"),
});

export const updateProfileSchema = z.object({
  fullname: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(255, "Nama lengkap maksimal 255 karakter"),
  username: z
    .string()
    .trim()
    .min(4, "Username minimal 4 karakter")
    .max(50, "Username maksimal 50 karakter")
    .regex(
      /^[a-zA-Z0-9_]+$/,
      "Username hanya boleh huruf, angka, dan underscore"
    ),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid")
    .max(255, "Email maksimal 255 karakter"),
  whatsappNumber: whatsappNumberSchema,
  avatarUrl: z
    .string()
    .trim()
    .max(500, "URL avatar tidak valid")
    .nullable()
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z
    .string()
    .min(1, "Password saat ini wajib diisi")
    .max(128, "Password maksimal 128 karakter"),
  newPassword: strongPasswordSchema,
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Format email tidak valid")
    .max(255, "Email maksimal 255 karakter"),
});

export const resetPasswordSchema = z.object({
  token: z
    .string()
    .trim()
    .min(20, "Token reset password tidak valid")
    .max(128, "Token reset password tidak valid"),
  newPassword: strongPasswordSchema,
});

export const verifyEmailSchema = z.object({
  token: z
    .string()
    .trim()
    .min(20, "Token verifikasi email tidak valid")
    .max(128, "Token verifikasi email tidak valid"),
});
