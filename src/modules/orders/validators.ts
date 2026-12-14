import { z } from "zod";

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
    addressId: z.coerce.number().int().positive().nullable().optional(),
    voucherCode: z.string().trim().max(50).nullable().optional(),
    paymentMethod: paymentMethodSchema.default("cod"),
    paymentProofUrl: z.string().trim().min(1).nullable().optional(),
    items: z
      .array(
        z.object({
          productId: z.number().int().positive(),
          variantId: z.number().int().positive().nullable().optional(),
          quantity: z.number().int().positive(),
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
  courier: z.string().trim().max(60).nullable().optional(),
  trackingNumber: z.string().trim().max(120).nullable().optional(),
});

export const uploadPaymentProofSchema = z.object({
  paymentProofUrl: z
    .string()
    .trim()
    .min(1, "Bukti pembayaran wajib diunggah"),
});

export const validatePaymentSchema = z.object({
  action: z.enum(["approve", "reject"]),
  note: z.string().trim().max(300).nullable().optional(),
});
