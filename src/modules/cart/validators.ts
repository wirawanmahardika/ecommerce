import { z } from "zod";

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
