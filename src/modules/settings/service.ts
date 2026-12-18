import { eq } from "drizzle-orm";
import { db, type DbExecutor } from "@/src/shared/db";
import { cleanupReplacedS3Urls } from "@/src/shared/lib/s3";
import {
  normalizeShippingConfig,
  type ShippingConfig,
} from "@/src/shared/lib/shipping";
import {
  DEFAULT_STORE_SETTINGS,
  type StoreSettingsData,
} from "@/src/shared/lib/store-settings";
import { storeSettings } from "./schema";
import type { UpdateStoreSettingsInput } from "./validators";

const SINGLETON_ID = 1;

function mapRowToSettings(
  row: typeof storeSettings.$inferSelect | undefined
): StoreSettingsData {
  if (!row) {
    return {
      ...DEFAULT_STORE_SETTINGS,
      bankAccounts: DEFAULT_STORE_SETTINGS.bankAccounts.map((acc) => ({
        ...acc,
      })),
    };
  }

  return {
    storeName: row.storeName,
    storeTagline: row.storeTagline,
    storeDescription: row.storeDescription,
    logoUrl: row.logoUrl ?? null,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    whatsappNumber: row.whatsappNumber,
    storeAddress: row.storeAddress,
    instagramUrl: row.instagramUrl,
    tiktokUrl: row.tiktokUrl,
    heroBadge: row.heroBadge,
    heroTitle: row.heroTitle,
    heroSubtitle: row.heroSubtitle,
    heroImageUrl: row.heroImageUrl ?? null,
    shippingFee: row.shippingFee,
    shippingConfig: normalizeShippingConfig(row.shippingConfig, row.shippingFee),
    paymentExpiryHours: row.paymentExpiryHours,
    autoCompleteDays: row.autoCompleteDays,
    returnWindowDays: row.returnWindowDays,
    bankAccounts: Array.isArray(row.bankAccounts) ? row.bankAccounts : [],
    qrisMerchantName: row.qrisMerchantName,
    qrisNmid: row.qrisNmid,
    qrisImageUrl: row.qrisImageUrl ?? null,
  };
}

export async function getStoreSettings(
  executor: DbExecutor = db
): Promise<StoreSettingsData> {
  const [row] = await executor
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.id, SINGLETON_ID))
    .limit(1);

  return mapRowToSettings(row);
}

export async function getStoreShippingFee(
  executor: DbExecutor = db
): Promise<number> {
  const [row] = await executor
    .select({ shippingFee: storeSettings.shippingFee })
    .from(storeSettings)
    .where(eq(storeSettings.id, SINGLETON_ID))
    .limit(1);

  return row?.shippingFee ?? DEFAULT_STORE_SETTINGS.shippingFee;
}

export async function getStoreShippingConfig(
  executor: DbExecutor = db
): Promise<{ shippingFee: number; shippingConfig: ShippingConfig }> {
  const [row] = await executor
    .select({
      shippingFee: storeSettings.shippingFee,
      shippingConfig: storeSettings.shippingConfig,
    })
    .from(storeSettings)
    .where(eq(storeSettings.id, SINGLETON_ID))
    .limit(1);

  const shippingFee = row?.shippingFee ?? DEFAULT_STORE_SETTINGS.shippingFee;
  return {
    shippingFee,
    shippingConfig: normalizeShippingConfig(row?.shippingConfig, shippingFee),
  };
}

export async function getStorePaymentExpiryHours(
  executor: DbExecutor = db
): Promise<number> {
  const [row] = await executor
    .select({ paymentExpiryHours: storeSettings.paymentExpiryHours })
    .from(storeSettings)
    .where(eq(storeSettings.id, SINGLETON_ID))
    .limit(1);

  return row?.paymentExpiryHours ?? DEFAULT_STORE_SETTINGS.paymentExpiryHours;
}

export async function getStoreOrderPolicies(executor: DbExecutor = db): Promise<{
  paymentExpiryHours: number;
  autoCompleteDays: number;
  returnWindowDays: number;
}> {
  const [row] = await executor
    .select({
      paymentExpiryHours: storeSettings.paymentExpiryHours,
      autoCompleteDays: storeSettings.autoCompleteDays,
      returnWindowDays: storeSettings.returnWindowDays,
    })
    .from(storeSettings)
    .where(eq(storeSettings.id, SINGLETON_ID))
    .limit(1);

  return {
    paymentExpiryHours:
      row?.paymentExpiryHours ?? DEFAULT_STORE_SETTINGS.paymentExpiryHours,
    autoCompleteDays:
      row?.autoCompleteDays ?? DEFAULT_STORE_SETTINGS.autoCompleteDays,
    returnWindowDays:
      row?.returnWindowDays ?? DEFAULT_STORE_SETTINGS.returnWindowDays,
  };
}

export async function updateStoreSettings(
  input: UpdateStoreSettingsInput
): Promise<StoreSettingsData> {
  const { updated, previousUrls } = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        logoUrl: storeSettings.logoUrl,
        heroImageUrl: storeSettings.heroImageUrl,
        qrisImageUrl: storeSettings.qrisImageUrl,
      })
      .from(storeSettings)
      .where(eq(storeSettings.id, SINGLETON_ID))
      .limit(1);

    const values = {
      id: SINGLETON_ID,
      storeName: input.storeName,
      storeTagline: input.storeTagline,
      storeDescription: input.storeDescription,
      logoUrl: input.logoUrl ?? null,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      whatsappNumber: input.whatsappNumber,
      storeAddress: input.storeAddress,
      instagramUrl: input.instagramUrl,
      tiktokUrl: input.tiktokUrl,
      heroBadge: input.heroBadge,
      heroTitle: input.heroTitle,
      heroSubtitle: input.heroSubtitle,
      heroImageUrl: input.heroImageUrl ?? null,
      shippingFee: input.shippingConfig.zoneRates.jawa_bali,
      shippingConfig: input.shippingConfig,
      paymentExpiryHours: input.paymentExpiryHours,
      autoCompleteDays: input.autoCompleteDays,
      returnWindowDays: input.returnWindowDays,
      bankAccounts: input.bankAccounts,
      qrisMerchantName: input.qrisMerchantName,
      qrisNmid: input.qrisNmid,
      qrisImageUrl: input.qrisImageUrl ?? null,
      updatedAt: new Date(),
    };

    const [saved] = await tx
      .insert(storeSettings)
      .values(values)
      .onConflictDoUpdate({
        target: storeSettings.id,
        set: {
          storeName: values.storeName,
          storeTagline: values.storeTagline,
          storeDescription: values.storeDescription,
          logoUrl: values.logoUrl,
          contactEmail: values.contactEmail,
          contactPhone: values.contactPhone,
          whatsappNumber: values.whatsappNumber,
          storeAddress: values.storeAddress,
          instagramUrl: values.instagramUrl,
          tiktokUrl: values.tiktokUrl,
          heroBadge: values.heroBadge,
          heroTitle: values.heroTitle,
          heroSubtitle: values.heroSubtitle,
          heroImageUrl: values.heroImageUrl,
          shippingFee: values.shippingFee,
          shippingConfig: values.shippingConfig,
          paymentExpiryHours: values.paymentExpiryHours,
          autoCompleteDays: values.autoCompleteDays,
          returnWindowDays: values.returnWindowDays,
          bankAccounts: values.bankAccounts,
          qrisMerchantName: values.qrisMerchantName,
          qrisNmid: values.qrisNmid,
          qrisImageUrl: values.qrisImageUrl,
          updatedAt: values.updatedAt,
        },
      })
      .returning();

    return {
      updated: saved,
      previousUrls: existing
        ? [existing.logoUrl, existing.heroImageUrl, existing.qrisImageUrl]
        : [],
    };
  });

  await cleanupReplacedS3Urls(previousUrls, [
    updated.logoUrl,
    updated.heroImageUrl,
    updated.qrisImageUrl,
  ]);

  return mapRowToSettings(updated);
}
