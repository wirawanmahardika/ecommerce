import { z } from "zod";

const MAX_PG_INT = 2_147_483_647;

export const markNotificationReadSchema = z
  .object({
    id: z.coerce
      .number()
      .int()
      .positive("ID notifikasi tidak valid")
      .max(MAX_PG_INT, "ID notifikasi tidak valid")
      .optional(),
    markAll: z.boolean().optional(),
  })
  .refine((data) => data.markAll === true || data.id != null, {
    message: "Tentukan ID notifikasi atau pilih tandai semua terbaca",
  });
