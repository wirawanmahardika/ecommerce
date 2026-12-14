import { z } from "zod";

export const addressSchema = z.object({
  label: z.string().min(1, "Label alamat wajib diisi").max(60),
  recipientName: z.string().min(2, "Nama penerima minimal 2 karakter").max(120),
  phone: z.string().min(8, "Nomor telepon minimal 8 digit").max(30),
  addressLine: z.string().min(5, "Alamat lengkap minimal 5 karakter").max(500),
  city: z.string().min(2, "Kota/Kabupaten wajib diisi").max(100),
  postalCode: z.string().min(4, "Kode pos minimal 4 karakter").max(20),
  isDefault: z.boolean().optional(),
});
