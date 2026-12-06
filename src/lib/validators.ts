import { z } from "zod";

export const signupSchema = z.object({
  fullname: z.string().min(2, "Nama lengkap minimal 2 karakter").max(255),
  username: z
    .string()
    .min(4, "Username minimal 4 karakter")
    .max(50, "Username maksimal 50 karakter")
    .regex(/^[a-zA-Z0-9_]+$/, "Username hanya boleh huruf, angka, dan underscore"),
  email: z.string().email("Format email tidak valid"),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .regex(/[A-Z]/, "Password harus mengandung minimal 1 huruf besar")
    .regex(/[0-9]/, "Password harus mengandung minimal 1 angka"),
});

export const loginSchema = z.object({
  identifier: z.string().min(1, "Username atau email wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const updateProfileSchema = z.object({
  fullname: z.string().min(2).max(255),
  username: z.string().min(4).max(50),
  email: z.string().email(),
  avatarUrl: z.string().nullable().optional(),
});

export const brandSchema = z.object({
  name: z.string().min(1, "Nama brand wajib diisi").max(120),
  logoUrl: z.string().nullable().optional(),
});

export const categorySchema = z.object({
  name: z.string().min(1, "Nama kategori wajib diisi").max(120),
  imageUrl: z.string().nullable().optional(),
  parentId: z.coerce.number().int().positive().nullable().optional(),
});

export const productImageSchema = z.object({
  url: z.string().min(1, "URL gambar wajib diisi"),
  alt: z.string().max(255).nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isPrimary: z.boolean().optional(),
});

export const productVariantSchema = z.object({
  sku: z.string().min(1, "SKU varian wajib diisi").max(100),
  name: z.string().min(1, "Nama varian wajib diisi").max(160),
  attributes: z.record(z.string(), z.string()).optional(),
  price: z.coerce.number().int().min(0, "Harga varian tidak boleh negatif"),
  stock: z.coerce.number().int().min(0, "Stok varian tidak boleh negatif"),
  imageUrl: z.string().nullable().optional(),
});

const productBaseSchema = z.object({
  name: z.string().min(1, "Nama produk wajib diisi").max(255),
  description: z.string().nullable().optional(),
  brandId: z.coerce.number().int().positive().optional(),
  brandName: z
    .string()
    .trim()
    .min(1, "Nama brand wajib diisi")
    .max(120, "Nama brand maksimal 120 karakter")
    .optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  categoryName: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi")
    .max(120, "Nama kategori maksimal 120 karakter")
    .optional(),
  price: z.coerce.number().int().min(0, "Harga tidak boleh negatif"),
  stock: z.coerce.number().int().min(0, "Stok tidak boleh negatif"),
  imageUrl: z.string().nullable().optional(),
  isFeatured: z.boolean().optional(),
  images: z.array(productImageSchema).optional(),
  variants: z.array(productVariantSchema).optional(),
});

export const productSchema = productBaseSchema
  .refine(
    (data) =>
      data.brandId != null ||
      (data.brandName != null && data.brandName.length > 0),
    {
      message: "Brand wajib diisi",
      path: ["brandName"],
    }
  )
  .refine(
    (data) =>
      data.categoryId != null ||
      (data.categoryName != null && data.categoryName.length > 0),
    {
      message: "Kategori wajib diisi",
      path: ["categoryName"],
    }
  );

export const updateProductSchema = productBaseSchema.partial();

export const addToCartSchema = z.object({
  productId: z.coerce.number().int().positive("Produk tidak valid"),
  variantId: z.coerce.number().int().positive().nullable().optional(),
  quantity: z.coerce.number().int().positive("Kuantitas minimal 1").default(1),
});

export const updateCartSchema = z
  .object({
    cartItemId: z.coerce.number().int().positive().optional(),
    productId: z.coerce.number().int().positive().optional(),
    variantId: z.coerce.number().int().positive().nullable().optional(),
    quantity: z.coerce.number().int("Kuantitas harus berupa angka bulat"),
  })
  .refine((data) => data.cartItemId != null || data.productId != null, {
    message: "cartItemId atau productId wajib diisi",
  });

export const addressSchema = z.object({
  label: z.string().min(1, "Label alamat wajib diisi").max(60),
  recipientName: z.string().min(2, "Nama penerima minimal 2 karakter").max(120),
  phone: z.string().min(8, "Nomor telepon minimal 8 digit").max(30),
  addressLine: z.string().min(5, "Alamat lengkap minimal 5 karakter").max(500),
  city: z.string().min(2, "Kota/Kabupaten wajib diisi").max(100),
  postalCode: z.string().min(4, "Kode pos minimal 4 karakter").max(20),
  isDefault: z.boolean().optional(),
});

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

export const createReviewSchema = z.object({
  orderId: z.coerce.number().int().positive("ID pesanan tidak valid"),
  productId: z.coerce.number().int().positive("ID produk tidak valid"),
  rating: z.coerce
    .number()
    .int("Rating harus bilangan bulat")
    .min(1, "Rating minimal 1")
    .max(5, "Rating maksimal 5"),
  comment: z
    .string()
    .trim()
    .max(1000, "Ulasan maksimal 1000 karakter")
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
  note: z.string().trim().max(300).nullable().optional(),
});
