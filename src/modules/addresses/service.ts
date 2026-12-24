import { and, desc, eq } from "drizzle-orm";
import { db, type DbExecutor } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { formatAddressDisplay } from "./regions.config";
import { userAddresses } from "./schema";

export type UserAddressRecord = typeof userAddresses.$inferSelect;

export interface CreateAddressInput {
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  province: string;
  city: string;
  district: string;
  postalCode: string;
  mapsUrl?: string | null;
  isDefault?: boolean;
}

export type UpdateAddressInput = Partial<CreateAddressInput>;

function normalizeOptionalUrl(value?: string | null): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value.trim() === "") return null;
  return value.trim();
}

export function formatSavedAddress(
  addr: Pick<
    UserAddressRecord,
    | "recipientName"
    | "phone"
    | "addressLine"
    | "district"
    | "city"
    | "province"
    | "postalCode"
    | "mapsUrl"
  >
): string {
  const formatted = formatAddressDisplay(addr);
  const mapsSuffix = addr.mapsUrl ? ` [Maps: ${addr.mapsUrl}]` : "";
  return `${addr.recipientName} (${addr.phone}) - ${formatted}${mapsSuffix}`;
}

export async function getUserAddressForCheckout(
  executor: DbExecutor,
  userId: string,
  addressId: number
): Promise<UserAddressRecord> {
  const [savedAddress] = await executor
    .select()
    .from(userAddresses)
    .where(
      and(eq(userAddresses.id, addressId), eq(userAddresses.userId, userId))
    )
    .limit(1);

  if (!savedAddress) {
    throw new AppError("Alamat tersimpan tidak ditemukan", 404);
  }
  return savedAddress;
}

export async function listUserAddresses(userId: string) {
  return db
    .select()
    .from(userAddresses)
    .where(eq(userAddresses.userId, userId))
    .orderBy(desc(userAddresses.isDefault), desc(userAddresses.createdAt));
}

export async function createUserAddress(
  userId: string,
  input: CreateAddressInput
) {
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: userAddresses.id })
      .from(userAddresses)
      .where(eq(userAddresses.userId, userId));

    const shouldBeDefault = input.isDefault === true || existing.length === 0;

    if (shouldBeDefault && existing.length > 0) {
      await tx
        .update(userAddresses)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(userAddresses.userId, userId));
    }

    const [created] = await tx
      .insert(userAddresses)
      .values({
        userId,
        label: input.label.trim(),
        recipientName: input.recipientName.trim(),
        phone: input.phone.trim(),
        addressLine: input.addressLine.trim(),
        province: input.province.trim(),
        city: input.city.trim(),
        district: input.district.trim(),
        postalCode: input.postalCode.trim(),
        mapsUrl: normalizeOptionalUrl(input.mapsUrl) ?? null,
        isDefault: shouldBeDefault,
      })
      .returning();

    return created;
  });
}

export async function updateUserAddress(
  userId: string,
  addressId: number,
  input: UpdateAddressInput
) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(userAddresses)
      .where(
        and(eq(userAddresses.id, addressId), eq(userAddresses.userId, userId))
      )
      .limit(1);

    if (!existing) {
      throw new AppError("Alamat tidak ditemukan", 404);
    }

    if (input.isDefault === true) {
      await tx
        .update(userAddresses)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(eq(userAddresses.userId, userId));
    }

    const [updated] = await tx
      .update(userAddresses)
      .set({
        ...(input.label !== undefined ? { label: input.label.trim() } : {}),
        ...(input.recipientName !== undefined
          ? { recipientName: input.recipientName.trim() }
          : {}),
        ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
        ...(input.addressLine !== undefined
          ? { addressLine: input.addressLine.trim() }
          : {}),
        ...(input.province !== undefined
          ? { province: input.province.trim() }
          : {}),
        ...(input.city !== undefined ? { city: input.city.trim() } : {}),
        ...(input.district !== undefined
          ? { district: input.district.trim() }
          : {}),
        ...(input.postalCode !== undefined
          ? { postalCode: input.postalCode.trim() }
          : {}),
        ...(input.mapsUrl !== undefined
          ? { mapsUrl: normalizeOptionalUrl(input.mapsUrl) ?? null }
          : {}),
        ...(input.isDefault !== undefined
          ? { isDefault: input.isDefault }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(userAddresses.id, addressId))
      .returning();

    return updated;
  });
}

export async function deleteUserAddress(userId: string, addressId: number) {
  return db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(userAddresses)
      .where(
        and(eq(userAddresses.id, addressId), eq(userAddresses.userId, userId))
      )
      .returning();

    if (!deleted) {
      throw new AppError("Alamat tidak ditemukan", 404);
    }

    if (deleted.isDefault) {
      const [nextAddress] = await tx
        .select({ id: userAddresses.id })
        .from(userAddresses)
        .where(eq(userAddresses.userId, userId))
        .orderBy(desc(userAddresses.createdAt))
        .limit(1);

      if (nextAddress) {
        await tx
          .update(userAddresses)
          .set({ isDefault: true, updatedAt: new Date() })
          .where(eq(userAddresses.id, nextAddress.id));
      }
    }

    return deleted;
  });
}
