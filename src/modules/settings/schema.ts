import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";
import {
  DEFAULT_STORE_SETTINGS,
  type BankAccountSetting,
} from "@/src/shared/lib/store-settings";
import type { ShippingConfig } from "@/src/shared/lib/shipping";

export const storeSettings = pgTable("store_settings", {
  id: integer("id").primaryKey().default(1),
  storeName: varchar("store_name", { length: 120 })
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.storeName),
  storeTagline: varchar("store_tagline", { length: 160 })
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.storeTagline),
  storeDescription: text("store_description")
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.storeDescription),
  logoUrl: text("logo_url"),
  contactEmail: varchar("contact_email", { length: 160 })
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.contactEmail),
  contactPhone: varchar("contact_phone", { length: 40 })
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.contactPhone),
  whatsappNumber: varchar("whatsapp_number", { length: 40 })
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.whatsappNumber),
  storeAddress: text("store_address")
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.storeAddress),
  instagramUrl: text("instagram_url")
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.instagramUrl),
  tiktokUrl: text("tiktok_url")
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.tiktokUrl),
  heroBadge: varchar("hero_badge", { length: 120 })
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.heroBadge),
  heroTitle: varchar("hero_title", { length: 160 })
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.heroTitle),
  heroSubtitle: text("hero_subtitle")
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.heroSubtitle),
  heroImageUrl: text("hero_image_url"),
  shippingFee: integer("shipping_fee")
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.shippingFee),
  shippingConfig: jsonb("shipping_config")
    .$type<ShippingConfig>()
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.shippingConfig),
  paymentExpiryHours: integer("payment_expiry_hours")
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.paymentExpiryHours),
  autoCompleteDays: integer("auto_complete_days")
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.autoCompleteDays),
  returnWindowDays: integer("return_window_days")
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.returnWindowDays),
  bankAccounts: jsonb("bank_accounts")
    .$type<BankAccountSetting[]>()
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.bankAccounts),
  qrisMerchantName: varchar("qris_merchant_name", { length: 160 })
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.qrisMerchantName),
  qrisNmid: varchar("qris_nmid", { length: 80 })
    .notNull()
    .default(DEFAULT_STORE_SETTINGS.qrisNmid),
  qrisImageUrl: text("qris_image_url"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
