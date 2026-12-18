import { z } from "zod";

const MAX_PG_INT = 2_147_483_647;

const optionalDateStringSchema = z
  .string()
  .trim()
  .refine((val) => val === "" || !Number.isNaN(Date.parse(val)), {
    message: "Format tanggal voucher tidak valid",
  })
  .nullable()
  .optional();

const voucherFields = {
  code: z
    .string()
    .trim()
    .min(3, "Kode voucher minimal 3 karakter")
    .max(50, "Kode voucher maksimal 50 karakter")
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "Kode voucher hanya boleh huruf, angka, strip, dan underscore"
    ),
  description: z
    .string()
    .trim()
    .max(300, "Deskripsi maksimal 300 karakter")
    .nullable()
    .optional(),
  discountType: z.enum(["percentage", "fixed"]),
  discountValue: z.coerce
    .number()
    .int("Nilai diskon harus bilangan bulat")
    .positive("Nilai diskon harus lebih dari 0")
    .max(MAX_PG_INT, "Nilai diskon melebihi batas maksimum"),
  minOrderAmount: z.coerce
    .number()
    .int("Minimal belanja harus bilangan bulat")
    .min(0, "Minimal belanja tidak boleh negatif")
    .max(MAX_PG_INT, "Minimal belanja melebihi batas maksimum"),
  maxDiscountAmount: z.coerce
    .number()
    .int("Maksimal diskon harus bilangan bulat")
    .positive("Maksimal diskon harus lebih dari 0")
    .max(MAX_PG_INT, "Maksimal diskon melebihi batas maksimum")
    .nullable()
    .optional(),
  usageLimit: z.coerce
    .number()
    .int("Batas penggunaan harus bilangan bulat")
    .positive("Batas penggunaan minimal 1")
    .max(MAX_PG_INT, "Batas penggunaan melebihi batas maksimum")
    .nullable()
    .optional(),
  perUserLimit: z.coerce
    .number()
    .int("Batas per pengguna harus bilangan bulat")
    .positive("Batas per pengguna minimal 1")
    .max(MAX_PG_INT, "Batas per pengguna melebihi batas maksimum")
    .nullable()
    .optional(),
  isActive: z.boolean().optional(),
  startsAt: optionalDateStringSchema,
  expiresAt: optionalDateStringSchema,
};

function applyVoucherRefinements<
  T extends z.ZodType<{
    discountType?: "percentage" | "fixed";
    discountValue?: number;
    startsAt?: string | null;
    expiresAt?: string | null;
  }>,
>(schema: T) {
  return schema
    .refine(
      (data) =>
        data.discountType !== "percentage" ||
        data.discountValue == null ||
        data.discountValue <= 100,
      {
        message: "Diskon persentase maksimal 100%",
        path: ["discountValue"],
      }
    )
    .refine(
      (data) => {
        if (!data.startsAt || !data.expiresAt) return true;
        return Date.parse(data.expiresAt) > Date.parse(data.startsAt);
      },
      {
        message: "Tanggal berakhir harus setelah tanggal mulai",
        path: ["expiresAt"],
      }
    );
}

export const voucherSchema = applyVoucherRefinements(
  z.object({
    ...voucherFields,
    minOrderAmount: voucherFields.minOrderAmount.default(0),
  })
);

export const updateVoucherSchema = applyVoucherRefinements(
  z.object(voucherFields).partial()
);

export const validateVoucherSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Kode voucher wajib diisi")
    .max(50, "Kode voucher maksimal 50 karakter"),
  subtotal: z.coerce
    .number()
    .int("Subtotal harus bilangan bulat")
    .min(0, "Subtotal tidak boleh negatif")
    .max(MAX_PG_INT, "Subtotal melebihi batas maksimum"),
});
