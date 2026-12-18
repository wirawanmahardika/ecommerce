import { z } from "zod";

const MAX_PG_INT = 2_147_483_647;

export const toggleWishlistSchema = z.object({
  productId: z.coerce
    .number()
    .int("ID produk harus bilangan bulat")
    .positive("ID produk tidak valid")
    .max(MAX_PG_INT, "ID produk tidak valid"),
});
