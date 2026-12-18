import {
  DEFAULT_SHIPPING_CONFIG,
  type ShippingConfig,
} from "./shipping";

export interface BankAccountSetting {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface StoreSettingsData {
  storeName: string;
  storeTagline: string;
  storeDescription: string;
  logoUrl: string | null;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  storeAddress: string;
  instagramUrl: string;
  tiktokUrl: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string | null;
  shippingFee: number;
  shippingConfig: ShippingConfig;
  paymentExpiryHours: number;
  autoCompleteDays: number;
  returnWindowDays: number;
  bankAccounts: BankAccountSetting[];
  qrisMerchantName: string;
  qrisNmid: string;
  qrisImageUrl: string | null;
}

export const DEFAULT_STORE_SETTINGS: StoreSettingsData = {
  storeName: "TokoSedia",
  storeTagline: "Fashion & E-Commerce",
  storeDescription:
    "Destinasi fashion modern dengan koleksi pilihan, pembayaran COD, Transfer Bank, & QRIS, serta pengiriman cepat ke seluruh Indonesia.",
  logoUrl: null,
  contactEmail: "support@tokosedia.com",
  contactPhone: "+62 812-3456-7890",
  whatsappNumber: "",
  storeAddress: "",
  instagramUrl: "",
  tiktokUrl: "",
  heroBadge: "Koleksi Fashion Terbaru 2026",
  heroTitle: "Temukan Gaya Fashion Impianmu",
  heroSubtitle:
    "Belanja sneakers, pakaian, dan aksesoris original dengan pilihan pembayaran fleksibel via COD, Transfer Bank, atau QRIS.",
  heroImageUrl: null,
  shippingFee: 15000,
  shippingConfig: DEFAULT_SHIPPING_CONFIG,
  paymentExpiryHours: 24,
  autoCompleteDays: 3,
  returnWindowDays: 7,
  bankAccounts: [
    {
      bankName: "BCA",
      accountNumber: "1234-5678-90",
      accountHolder: "TokoSedia Official",
    },
    {
      bankName: "Mandiri",
      accountNumber: "9876-5432-10",
      accountHolder: "TokoSedia Official",
    },
  ],
  qrisMerchantName: "TokoSedia Official",
  qrisNmid: "ID1026001234567",
  qrisImageUrl: null,
};

export function formatBankAccountsSummary(
  accounts: BankAccountSetting[]
): string {
  if (!accounts.length) return "Transfer Bank";
  return accounts
    .map((acc) => `${acc.bankName} ${acc.accountNumber}`)
    .join(" / ");
}

export function normalizeWhatsappHref(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return null;
  const normalized = digits.startsWith("0")
    ? `62${digits.slice(1)}`
    : digits.startsWith("62")
      ? digits
      : `62${digits}`;
  return `https://wa.me/${normalized}`;
}
