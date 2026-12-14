import { z } from "zod";

export const voucherSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Kode voucher minimal 3 karakter")
    .max(50, "Kode voucher maksimal 50 karakter")
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "Kode voucher hanya boleh huruf, angka, strip, dan underscore"
    ),
  description: z.string().max(300).nullable().optional(),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.coerce
    .number()
    .int("Nilai diskon harus bilangan bulat")
    .positive("Nilai diskon harus lebih dari 0"),
  minOrderAmount: z.coerce.number().int().min(0).default(0),
  maxDiscountAmount: z.coerce.number().int().positive().nullable().optional(),
  usageLimit: z.coerce.number().int().positive().nullable().optional(),
  isActive: z.boolean().optional(),
  startsAt: z.string().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
});

export const validateVoucherSchema = z.object({
  code: z.string().trim().min(1, "Kode voucher wajib diisi"),
  subtotal: z.coerce.number().int().min(0),
});
