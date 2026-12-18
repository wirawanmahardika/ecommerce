import { z } from "zod";
import { DEFAULT_SHIPPING_CONFIG } from "@/src/shared/lib/shipping";

const MAX_PG_INT = 2147483647;

const optionalImageUrlSchema = z
  .string()
  .trim()
  .max(2000, "URL gambar terlalu panjang")
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("/") ||
      val.startsWith("http://") ||
      val.startsWith("https://"),
    "URL gambar tidak valid"
  )
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalSocialUrlSchema = z
  .string()
  .trim()
  .max(500, "URL sosial media terlalu panjang")
  .refine(
    (val) =>
      val === "" || val.startsWith("http://") || val.startsWith("https://"),
    "URL sosial media harus diawali http:// atau https://"
  )
  .default("");

export const bankAccountSchema = z.object({
  bankName: z
    .string()
    .trim()
    .min(1, "Nama bank wajib diisi")
    .max(60, "Nama bank maksimal 60 karakter"),
  accountNumber: z
    .string()
    .trim()
    .min(3, "Nomor rekening minimal 3 karakter")
    .max(60, "Nomor rekening maksimal 60 karakter"),
  accountHolder: z
    .string()
    .trim()
    .min(2, "Nama pemilik rekening minimal 2 karakter")
    .max(120, "Nama pemilik rekening maksimal 120 karakter"),
});

const zoneRateField = z.coerce
  .number()
  .int("Tarif ongkir harus berupa bilangan bulat")
  .min(0, "Tarif ongkir tidak boleh negatif")
  .max(MAX_PG_INT, "Tarif ongkir terlalu besar");

export const shippingConfigSchema = z.object({
  freeShippingMinSubtotal: z.coerce
    .number()
    .int("Minimal belanja gratis ongkir harus berupa bilangan bulat")
    .min(0, "Minimal belanja tidak boleh negatif")
    .max(MAX_PG_INT, "Minimal belanja terlalu besar")
    .default(DEFAULT_SHIPPING_CONFIG.freeShippingMinSubtotal),
  zoneRates: z
    .object({
      jawa_bali: zoneRateField.default(
        DEFAULT_SHIPPING_CONFIG.zoneRates.jawa_bali
      ),
      sumatera: zoneRateField.default(
        DEFAULT_SHIPPING_CONFIG.zoneRates.sumatera
      ),
      kalimantan: zoneRateField.default(
        DEFAULT_SHIPPING_CONFIG.zoneRates.kalimantan
      ),
      sulawesi_nusa: zoneRateField.default(
        DEFAULT_SHIPPING_CONFIG.zoneRates.sulawesi_nusa
      ),
      maluku_papua: zoneRateField.default(
        DEFAULT_SHIPPING_CONFIG.zoneRates.maluku_papua
      ),
    })
    .default(DEFAULT_SHIPPING_CONFIG.zoneRates),
});

export const updateStoreSettingsSchema = z.object({
  storeName: z
    .string()
    .trim()
    .min(2, "Nama toko minimal 2 karakter")
    .max(120, "Nama toko maksimal 120 karakter"),
  storeTagline: z
    .string()
    .trim()
    .max(160, "Tagline toko maksimal 160 karakter")
    .default(""),
  storeDescription: z
    .string()
    .trim()
    .max(1000, "Deskripsi toko maksimal 1000 karakter")
    .default(""),
  logoUrl: optionalImageUrlSchema,
  contactEmail: z
    .string()
    .trim()
    .max(160, "Email kontak maksimal 160 karakter")
    .refine(
      (val) => val === "" || z.string().email().safeParse(val).success,
      "Format email kontak tidak valid"
    )
    .default(""),
  contactPhone: z
    .string()
    .trim()
    .max(40, "Nomor telepon maksimal 40 karakter")
    .default(""),
  whatsappNumber: z
    .string()
    .trim()
    .max(40, "Nomor WhatsApp maksimal 40 karakter")
    .default(""),
  storeAddress: z
    .string()
    .trim()
    .max(500, "Alamat toko maksimal 500 karakter")
    .default(""),
  instagramUrl: optionalSocialUrlSchema,
  tiktokUrl: optionalSocialUrlSchema,
  heroBadge: z
    .string()
    .trim()
    .max(120, "Badge hero maksimal 120 karakter")
    .default(""),
  heroTitle: z
    .string()
    .trim()
    .min(2, "Judul hero minimal 2 karakter")
    .max(160, "Judul hero maksimal 160 karakter"),
  heroSubtitle: z
    .string()
    .trim()
    .max(500, "Subjudul hero maksimal 500 karakter")
    .default(""),
  heroImageUrl: optionalImageUrlSchema,
  shippingFee: z.coerce
    .number()
    .int("Ongkos kirim harus berupa bilangan bulat")
    .min(0, "Ongkos kirim tidak boleh negatif")
    .max(MAX_PG_INT, "Ongkos kirim terlalu besar"),
  shippingConfig: shippingConfigSchema.default(DEFAULT_SHIPPING_CONFIG),
  paymentExpiryHours: z.coerce
    .number()
    .int("Batas waktu pembayaran harus berupa bilangan bulat")
    .min(1, "Batas waktu pembayaran minimal 1 jam")
    .max(168, "Batas waktu pembayaran maksimal 168 jam (7 hari)")
    .default(24),
  autoCompleteDays: z.coerce
    .number()
    .int("Masa selesai otomatis harus berupa bilangan bulat")
    .min(1, "Masa selesai otomatis minimal 1 hari")
    .max(30, "Masa selesai otomatis maksimal 30 hari")
    .default(3),
  returnWindowDays: z.coerce
    .number()
    .int("Batas waktu pengajuan retur harus berupa bilangan bulat")
    .min(1, "Batas waktu pengajuan retur minimal 1 hari")
    .max(60, "Batas waktu pengajuan retur maksimal 60 hari")
    .default(7),
  bankAccounts: z
    .array(bankAccountSchema)
    .max(10, "Maksimal 10 rekening bank")
    .default([]),
  qrisMerchantName: z
    .string()
    .trim()
    .max(160, "Nama merchant QRIS maksimal 160 karakter")
    .default(""),
  qrisNmid: z
    .string()
    .trim()
    .max(80, "NMID QRIS maksimal 80 karakter")
    .default(""),
  qrisImageUrl: optionalImageUrlSchema,
});

export type UpdateStoreSettingsInput = z.infer<typeof updateStoreSettingsSchema>;
