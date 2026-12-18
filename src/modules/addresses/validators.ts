import { z } from "zod";

export const addressSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Label alamat wajib diisi")
    .max(60, "Label alamat maksimal 60 karakter"),
  recipientName: z
    .string()
    .trim()
    .min(2, "Nama penerima minimal 2 karakter")
    .max(120, "Nama penerima maksimal 120 karakter"),
  phone: z
    .string()
    .trim()
    .min(8, "Nomor telepon minimal 8 digit")
    .max(30, "Nomor telepon maksimal 30 karakter"),
  addressLine: z
    .string()
    .trim()
    .min(5, "Alamat lengkap minimal 5 karakter")
    .max(500, "Alamat lengkap maksimal 500 karakter"),
  city: z
    .string()
    .trim()
    .min(2, "Kota/Kabupaten wajib diisi")
    .max(100, "Kota/Kabupaten maksimal 100 karakter"),
  postalCode: z
    .string()
    .trim()
    .min(4, "Kode pos minimal 4 karakter")
    .max(20, "Kode pos maksimal 20 karakter"),
  isDefault: z.boolean().optional(),
});
