import { z } from "zod";

const MAX_PG_INT = 2_147_483_647;

export const paymentMethodSchema = z.enum(["cod", "transfer", "qris"]);

export const paymentStatusSchema = z.enum([
  "unpaid",
  "waiting_verification",
  "paid",
  "rejected",
]);

export const checkoutSchema = z
  .object({
    shippingAddress: z.string().trim().optional(),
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
