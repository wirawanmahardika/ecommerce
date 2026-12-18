import { z } from "zod";

const MAX_PG_INT = 2_147_483_647;

export const paymentMethodSchema = z.enum(["cod", "transfer", "qris"]);

export const shippingServiceSchema = z.enum(["hemat", "reguler", "express"]);

export const paymentStatusSchema = z.enum([
  "unpaid",
  "waiting_verification",
  "paid",
  "rejected",
]);

export const checkoutSchema = z
  .object({
    shippingAddress: z.string().trim().optional(),
    shippingProvince: z
      .string()
      .trim()
      .max(100, "Nama provinsi maksimal 100 karakter")
      .nullable()
      .optional(),
    shippingService: shippingServiceSchema.default("reguler"),
    addressId: z.coerce
      .number()
      .int()
      .positive("ID alamat tidak valid")
      .max(MAX_PG_INT, "ID alamat tidak valid")
      .nullable()
      .optional(),
    voucherCode: z
      .string()
      .trim()
      .max(50, "Kode voucher maksimal 50 karakter")
      .nullable()
      .optional(),
    paymentMethod: paymentMethodSchema.default("cod"),
    paymentProofUrl: z.string().trim().min(1).nullable().optional(),
    items: z
      .array(
        z.object({
          productId: z.coerce
            .number()
            .int()
            .positive("ID produk tidak valid")
            .max(MAX_PG_INT, "ID produk tidak valid"),
          variantId: z.coerce
            .number()
            .int()
            .positive("ID varian tidak valid")
            .max(MAX_PG_INT, "ID varian tidak valid")
            .nullable()
            .optional(),
          quantity: z.coerce
            .number()
            .int("Kuantitas harus bilangan bulat")
            .positive("Kuantitas minimal 1")
            .max(MAX_PG_INT, "Kuantitas melebihi batas maksimum"),
        })
      )
      .optional(),
  })
  .refine(
    (data) =>
      data.addressId != null ||
      (data.shippingAddress != null && data.shippingAddress.length >= 5),
    {
      message:
        "Pilih alamat tersimpan atau masukkan alamat pengiriman minimal 5 karakter",
    }
  );

export const orderStatusSchema = z.enum([
  "pending",
  "processing",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
]);

export const updateOrderStatusSchema = z.object({
  status: orderStatusSchema,
  courier: z
    .string()
    .trim()
    .max(60, "Nama kurir maksimal 60 karakter")
    .nullable()
    .optional(),
  trackingNumber: z
    .string()
    .trim()
    .max(120, "Nomor resi maksimal 120 karakter")
    .nullable()
    .optional(),
});

export const uploadPaymentProofSchema = z.object({
  paymentProofUrl: z
    .string()
    .trim()
    .min(1, "Bukti pembayaran wajib diunggah"),
});

export const validatePaymentSchema = z.object({
  action: z.enum(["approve", "reject"]),
  note: z
    .string()
    .trim()
    .max(300, "Catatan maksimal 300 karakter")
    .nullable()
    .optional(),
});

export const orderReturnTypeSchema = z.enum(["return_refund", "refund_only"]);

export const orderReturnStatusSchema = z.enum([
  "requested",
  "approved",
  "rejected",
  "refunded",
]);

export const createOrderReturnSchema = z.object({
  type: orderReturnTypeSchema.default("return_refund"),
  reason: z
    .string()
    .trim()
    .min(3, "Pilih atau isi alasan retur minimal 3 karakter")
    .max(120, "Alasan retur maksimal 120 karakter"),
  description: z
    .string()
    .trim()
    .min(10, "Jelaskan kendala minimal 10 karakter")
    .max(1000, "Deskripsi kendala maksimal 1000 karakter"),
  evidenceUrl: z.string().trim().nullable().optional(),
});

export const updateOrderReturnSchema = z.object({
  status: z.enum(["approved", "rejected", "refunded"]),
  adminNote: z
    .string()
    .trim()
    .max(500, "Catatan admin maksimal 500 karakter")
    .nullable()
    .optional(),
});
