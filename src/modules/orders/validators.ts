import { z } from "zod";
import { INDONESIA_PROVINCES } from "@/src/modules/addresses/client";

const MAX_PG_INT = 2_147_483_647;
const VALID_PROVINCE_SET = new Set(
  INDONESIA_PROVINCES.map((province) => province.toLowerCase())
);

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
    shippingAddress: z
      .string()
      .trim()
      .max(1000, "Alamat pengiriman maksimal 1000 karakter")
      .optional(),
    shippingProvince: z
      .string()
      .trim()
      .max(100, "Nama provinsi maksimal 100 karakter")
      .refine(
        (val) => val === "" || VALID_PROVINCE_SET.has(val.toLowerCase()),
        "Provinsi pengiriman tidak valid"
      )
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
    buyerNote: z
      .string()
      .trim()
      .max(500, "Catatan pesanan maksimal 500 karakter")
      .nullable()
      .optional(),
    paymentMethod: paymentMethodSchema.default("cod"),
    paymentProofUrl: z
      .string()
      .trim()
      .min(1)
      .max(500, "URL bukti pembayaran tidak valid")
      .nullable()
      .optional(),
    cartItemIds: z
      .array(
        z.coerce
          .number()
          .int()
          .positive("ID item keranjang tidak valid")
          .max(MAX_PG_INT, "ID item keranjang tidak valid")
      )
      .max(100, "Maksimal 100 item keranjang per checkout")
      .optional(),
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
            .max(999, "Kuantitas maksimal 999 per item"),
        })
      )
      .max(50, "Maksimal 50 jenis produk per pesanan")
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
    .min(1, "Bukti pembayaran wajib diunggah")
    .max(500, "URL bukti pembayaran tidak valid"),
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
  evidenceUrl: z
    .string()
    .trim()
    .max(500, "URL bukti retur tidak valid")
    .nullable()
    .optional(),
  items: z
    .array(
      z.object({
        orderItemId: z.coerce
          .number()
          .int()
          .positive("ID item pesanan tidak valid")
          .max(MAX_PG_INT, "ID item pesanan tidak valid"),
        quantity: z.coerce
          .number()
          .int("Kuantitas retur harus bilangan bulat")
          .positive("Kuantitas retur minimal 1")
          .max(MAX_PG_INT, "Kuantitas retur melebihi batas"),
      })
    )
    .optional(),
  refundBankName: z
    .string()
    .trim()
    .max(60, "Nama bank/e-wallet maksimal 60 karakter")
    .nullable()
    .optional(),
  refundAccountNumber: z
    .string()
    .trim()
    .max(60, "Nomor rekening/e-wallet maksimal 60 karakter")
    .nullable()
    .optional(),
  refundAccountHolder: z
    .string()
    .trim()
    .max(120, "Nama pemilik rekening maksimal 120 karakter")
    .nullable()
    .optional(),
});

export const submitReturnTrackingSchema = z.object({
  returnCourier: z
    .string()
    .trim()
    .min(2, "Nama ekspedisi minimal 2 karakter")
    .max(60, "Nama ekspedisi maksimal 60 karakter"),
  returnTrackingNumber: z
    .string()
    .trim()
    .min(3, "Nomor resi pengembalian minimal 3 karakter")
    .max(120, "Nomor resi pengembalian maksimal 120 karakter"),
});

export const updateOrderReturnSchema = z.object({
  status: z.enum(["approved", "rejected", "refunded"]),
  adminNote: z
    .string()
    .trim()
    .max(500, "Catatan admin maksimal 500 karakter")
    .nullable()
    .optional(),
  refundAmount: z.coerce
    .number()
    .int("Nominal refund harus bilangan bulat")
    .min(0, "Nominal refund tidak boleh negatif")
    .max(MAX_PG_INT, "Nominal refund melebihi batas")
    .optional(),
  restoreStock: z.boolean().optional(),
});
