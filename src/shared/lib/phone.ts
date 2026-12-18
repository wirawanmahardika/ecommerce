/**
 * Menormalisasi nomor telepon Indonesia / internasional menjadi format angka E.164 tanpa "+".
 * Contoh: "0812-3456-7890" -> "6281234567890", "+62 812 3456" -> "628123456".
 */
export function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export function isValidWhatsAppPhone(normalized: string): boolean {
  return /^\d{10,15}$/.test(normalized);
}
