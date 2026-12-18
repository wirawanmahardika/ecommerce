import { z } from "zod";

const ALLOWED_MAPS_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "maps.google.com",
  "maps.google.co.id",
  "google.com",
  "www.google.com",
  "google.co.id",
  "www.google.co.id",
]);

function isValidGoogleMapsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    return ALLOWED_MAPS_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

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
  province: z
    .string()
    .trim()
    .min(2, "Provinsi wajib dipilih")
    .max(100, "Provinsi maksimal 100 karakter"),
  city: z
    .string()
    .trim()
    .min(2, "Kota/Kabupaten wajib diisi")
    .max(100, "Kota/Kabupaten maksimal 100 karakter"),
  district: z
    .string()
    .trim()
    .min(2, "Kecamatan minimal 2 karakter")
    .max(100, "Kecamatan maksimal 100 karakter"),
  postalCode: z
    .string()
    .trim()
    .min(4, "Kode pos minimal 4 karakter")
    .max(20, "Kode pos maksimal 20 karakter"),
  mapsUrl: z
    .string()
    .trim()
    .max(500, "Link Google Maps maksimal 500 karakter")
    .refine((val) => val === "" || isValidGoogleMapsUrl(val), {
      message: "Masukkan link Google Maps yang valid (contoh: https://maps.app.goo.gl/...)",
    })
    .nullable()
    .optional(),
  isDefault: z.boolean().optional(),
});
