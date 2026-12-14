import { z } from "zod";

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
