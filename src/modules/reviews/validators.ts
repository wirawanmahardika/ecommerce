import { z } from "zod";

const MAX_PG_INT = 2_147_483_647;

export const createReviewSchema = z.object({
  orderId: z.coerce
    .number()
    .int()
    .positive("ID pesanan tidak valid")
    .max(MAX_PG_INT, "ID pesanan tidak valid"),
  productId: z.coerce
    .number()
    .int()
    .positive("ID produk tidak valid")
    .max(MAX_PG_INT, "ID produk tidak valid"),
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
