import { z } from "zod";

const MAX_PG_INT = 2_147_483_647;

export const addToCartSchema = z.object({
  productId: z.coerce
    .number()
    .int()
    .positive("Produk tidak valid")
    .max(MAX_PG_INT, "ID produk tidak valid"),
  variantId: z.coerce
    .number()
    .int()
    .positive("Varian tidak valid")
    .max(MAX_PG_INT, "ID varian tidak valid")
    .nullable()
    .optional(),
  quantity: z.coerce
    .number()
    .int("Kuantitas harus berupa angka bulat")
    .positive("Kuantitas minimal 1")
    .max(MAX_PG_INT, "Kuantitas melebihi batas maksimum")
    .default(1),
});

export const updateCartSchema = z
  .object({
    cartItemId: z.coerce
      .number()
      .int()
      .positive("ID item keranjang tidak valid")
      .max(MAX_PG_INT, "ID item keranjang tidak valid")
      .optional(),
    productId: z.coerce
      .number()
      .int()
      .positive("Produk tidak valid")
      .max(MAX_PG_INT, "ID produk tidak valid")
      .optional(),
    variantId: z.coerce
      .number()
      .int()
      .positive("Varian tidak valid")
      .max(MAX_PG_INT, "ID varian tidak valid")
      .nullable()
      .optional(),
    quantity: z.coerce
      .number()
      .int("Kuantitas harus berupa angka bulat")
      .max(MAX_PG_INT, "Kuantitas melebihi batas maksimum"),
  })
  .refine((data) => data.cartItemId != null || data.productId != null, {
    message: "cartItemId atau productId wajib diisi",
  });
