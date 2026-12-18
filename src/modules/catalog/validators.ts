import { z } from "zod";

const MAX_PG_INT = 2_147_483_647;

export const brandSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama brand wajib diisi")
    .max(120, "Nama brand maksimal 120 karakter"),
  logoUrl: z.string().trim().nullable().optional(),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi")
    .max(120, "Nama kategori maksimal 120 karakter"),
  imageUrl: z.string().trim().nullable().optional(),
  parentId: z.coerce
    .number()
    .int()
    .positive("Kategori induk tidak valid")
    .max(MAX_PG_INT, "Kategori induk tidak valid")
    .nullable()
    .optional(),
});

export const productImageSchema = z.object({
  url: z.string().trim().min(1, "URL gambar wajib diisi"),
  alt: z
    .string()
    .trim()
    .max(255, "Teks alternatif gambar maksimal 255 karakter")
    .nullable()
    .optional(),
  sortOrder: z.coerce
    .number()
    .int("Urutan gambar harus bilangan bulat")
    .min(0, "Urutan gambar tidak boleh negatif")
    .max(MAX_PG_INT, "Urutan gambar melebihi batas maksimum")
    .optional(),
  isPrimary: z.boolean().optional(),
});

export const productVariantSchema = z.object({
  id: z.coerce
    .number()
    .int()
    .positive("ID varian tidak valid")
    .max(MAX_PG_INT, "ID varian tidak valid")
    .optional(),
  sku: z
    .string()
    .trim()
    .min(1, "SKU varian wajib diisi")
    .max(100, "SKU varian maksimal 100 karakter"),
  name: z
    .string()
    .trim()
    .min(1, "Nama varian wajib diisi")
    .max(160, "Nama varian maksimal 160 karakter"),
  attributes: z.record(z.string(), z.string()).optional(),
  price: z.coerce
    .number()
    .int("Harga varian harus bilangan bulat")
    .min(0, "Harga varian tidak boleh negatif")
    .max(MAX_PG_INT, "Harga varian melebihi batas maksimum"),
  stock: z.coerce
    .number()
    .int("Stok varian harus bilangan bulat")
    .min(0, "Stok varian tidak boleh negatif")
    .max(MAX_PG_INT, "Stok varian melebihi batas maksimum"),
  weightGrams: z.coerce
    .number()
    .int("Berat varian harus bilangan bulat (gram)")
    .min(10, "Berat varian minimal 10 gram")
    .max(100_000, "Berat varian maksimal 100.000 gram (100 kg)")
    .nullable()
    .optional(),
  imageUrl: z.string().trim().nullable().optional(),
});

const productBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama produk wajib diisi")
    .max(255, "Nama produk maksimal 255 karakter"),
  description: z.string().nullable().optional(),
  brandId: z.coerce
    .number()
    .int()
    .positive("Brand tidak valid")
    .max(MAX_PG_INT, "Brand tidak valid")
    .optional(),
  brandName: z
    .string()
    .trim()
    .min(1, "Nama brand wajib diisi")
    .max(120, "Nama brand maksimal 120 karakter")
    .optional(),
  categoryId: z.coerce
    .number()
    .int()
    .positive("Kategori tidak valid")
    .max(MAX_PG_INT, "Kategori tidak valid")
    .optional(),
  categoryName: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi")
    .max(120, "Nama kategori maksimal 120 karakter")
    .optional(),
  price: z.coerce
    .number()
    .int("Harga harus bilangan bulat")
    .min(0, "Harga tidak boleh negatif")
    .max(MAX_PG_INT, "Harga melebihi batas maksimum"),
  stock: z.coerce
    .number()
    .int("Stok harus bilangan bulat")
    .min(0, "Stok tidak boleh negatif")
    .max(MAX_PG_INT, "Stok melebihi batas maksimum"),
  weightGrams: z.coerce
    .number()
    .int("Berat produk harus bilangan bulat (gram)")
    .min(10, "Berat produk minimal 10 gram")
    .max(100_000, "Berat produk maksimal 100.000 gram (100 kg)")
    .default(500),
  imageUrl: z.string().trim().nullable().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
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
