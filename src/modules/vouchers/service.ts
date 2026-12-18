import { and, count, desc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db, type DbTransaction } from "@/src/shared/db";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/shared/lib/response";
import { voucherRedemptions, vouchers } from "./schema";

export type VoucherRecord = typeof vouchers.$inferSelect;

export interface CreateVoucherInput {
  code: string;
  description?: string | null;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  perUserLimit?: number | null;
  isActive?: boolean;
  startsAt?: string | null;
  expiresAt?: string | null;
}

export type UpdateVoucherInput = Partial<CreateVoucherInput>;

function parseOptionalDate(value?: string | null): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value.trim() === "") return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError("Format tanggal voucher tidak valid", 400);
  }
  return parsed;
}

export function calculateVoucherDiscount(
  voucher: Pick<
    VoucherRecord,
    "discountType" | "discountValue" | "maxDiscountAmount"
  >,
  subtotal: number
): number {
  if (subtotal <= 0) return 0;

  let discount =
    voucher.discountType === "percentage"
      ? Math.floor((subtotal * voucher.discountValue) / 100)
      : voucher.discountValue;

  if (
    voucher.discountType === "percentage" &&
    voucher.maxDiscountAmount != null
  ) {
    discount = Math.min(discount, voucher.maxDiscountAmount);
  }

  return Math.max(0, Math.min(discount, subtotal));
}

export function assertVoucherEligible(
  voucher: VoucherRecord,
  subtotal: number,
  now = new Date()
) {
  if (!voucher.isActive) {
    throw new AppError("Voucher sedang tidak aktif", 400);
  }
  if (voucher.startsAt && now < voucher.startsAt) {
    throw new AppError("Voucher belum mulai berlaku", 400);
  }
  if (voucher.expiresAt && now > voucher.expiresAt) {
    throw new AppError("Voucher sudah kedaluwarsa", 400);
  }
  if (voucher.usageLimit != null && voucher.usedCount >= voucher.usageLimit) {
    throw new AppError("Kuota penggunaan voucher sudah habis", 400);
  }
  if (subtotal < voucher.minOrderAmount) {
    throw new AppError(
      `Minimal belanja untuk voucher ini adalah Rp ${voucher.minOrderAmount.toLocaleString("id-ID")}`,
      400
    );
  }
}

export async function claimVoucherForOrder(
  tx: DbTransaction,
  rawCode: string,
  subtotal: number,
  userId?: string
): Promise<{
  voucherId: number;
  voucherCode: string;
  discountAmount: number;
}> {
  const normalizedCode = rawCode.trim().toUpperCase();
  const [voucher] = await tx
    .select()
    .from(vouchers)
    .where(eq(vouchers.code, normalizedCode))
    .limit(1);

  if (!voucher) {
    throw new AppError("Kode voucher tidak ditemukan", 404);
  }

  assertVoucherEligible(voucher, subtotal);

  // Enforce per-user quota atomically when perUserLimit is configured
  if (voucher.perUserLimit != null && userId) {
    await tx
      .insert(voucherRedemptions)
      .values({
        voucherId: voucher.id,
        userId,
        usedCount: 0,
      })
      .onConflictDoNothing();

    const [claimedUserQuota] = await tx
      .update(voucherRedemptions)
      .set({
        usedCount: sql`${voucherRedemptions.usedCount} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(voucherRedemptions.voucherId, voucher.id),
          eq(voucherRedemptions.userId, userId),
          lt(voucherRedemptions.usedCount, voucher.perUserLimit)
        )
      )
      .returning({ id: voucherRedemptions.id });

    if (!claimedUserQuota) {
      throw new AppError(
        `Anda sudah mencapai batas penggunaan voucher ini (maksimal ${voucher.perUserLimit}x per akun)`,
        400
      );
    }
  }

  // Atomic global quota claim prevents overshooting usageLimit under concurrency
  const [claimedVoucher] = await tx
    .update(vouchers)
    .set({
      usedCount: sql`${vouchers.usedCount} + 1`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(vouchers.id, voucher.id),
        eq(vouchers.isActive, true),
        or(
          isNull(vouchers.usageLimit),
          lt(vouchers.usedCount, vouchers.usageLimit)
        )
      )
    )
    .returning();

  if (!claimedVoucher) {
    throw new AppError("Kuota penggunaan voucher sudah habis", 409);
  }

  return {
    voucherId: claimedVoucher.id,
    voucherCode: claimedVoucher.code,
    discountAmount: calculateVoucherDiscount(claimedVoucher, subtotal),
  };
}

export async function releaseVoucherQuota(
  tx: DbTransaction,
  voucherId: number,
  userId?: string
): Promise<void> {
  await tx
    .update(vouchers)
    .set({
      usedCount: sql`GREATEST(${vouchers.usedCount} - 1, 0)`,
      updatedAt: new Date(),
    })
    .where(eq(vouchers.id, voucherId));

  if (userId) {
    await tx
      .update(voucherRedemptions)
      .set({
        usedCount: sql`GREATEST(${voucherRedemptions.usedCount} - 1, 0)`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(voucherRedemptions.voucherId, voucherId),
          eq(voucherRedemptions.userId, userId)
        )
      );
  }
}

export async function validateVoucherForSubtotal(
  rawCode: string,
  subtotal: number,
  userId?: string
) {
  const normalizedCode = rawCode.trim().toUpperCase();
  const [voucher] = await db
    .select()
    .from(vouchers)
    .where(eq(vouchers.code, normalizedCode))
    .limit(1);

  if (!voucher) {
    throw new AppError("Kode voucher tidak ditemukan", 404);
  }

  assertVoucherEligible(voucher, subtotal);

  if (voucher.perUserLimit != null && userId) {
    const [redemption] = await db
      .select({ usedCount: voucherRedemptions.usedCount })
      .from(voucherRedemptions)
      .where(
        and(
          eq(voucherRedemptions.voucherId, voucher.id),
          eq(voucherRedemptions.userId, userId)
        )
      )
      .limit(1);

    if ((redemption?.usedCount ?? 0) >= voucher.perUserLimit) {
      throw new AppError(
        `Anda sudah mencapai batas penggunaan voucher ini (maksimal ${voucher.perUserLimit}x per akun)`,
        400
      );
    }
  }

  const discountAmount = calculateVoucherDiscount(voucher, subtotal);

  return {
    voucher,
    discountAmount,
  };
}

export async function listVouchers(pagination: PaginationParams) {
  const [countResult, items] = await Promise.all([
    db.select({ total: count() }).from(vouchers),
    db
      .select()
      .from(vouchers)
      .orderBy(desc(vouchers.createdAt))
      .limit(pagination.limit)
      .offset(pagination.offset),
  ]);

  const total = Number(countResult[0]?.total ?? 0);
  return {
    items,
    meta: buildPaginationMeta(total, pagination.page, pagination.limit),
  };
}

export async function createVoucher(input: CreateVoucherInput) {
  const normalizedCode = input.code.trim().toUpperCase();

  if (input.discountType === "percentage" && input.discountValue > 100) {
    throw new AppError("Diskon persentase maksimal 100%", 400);
  }

  const startsAt = parseOptionalDate(input.startsAt) ?? null;
  const expiresAt = parseOptionalDate(input.expiresAt) ?? null;
  if (startsAt && expiresAt && expiresAt <= startsAt) {
    throw new AppError(
      "Tanggal kedaluwarsa harus lebih besar dari tanggal mulai",
      400
    );
  }

  const [created] = await db
    .insert(vouchers)
    .values({
      code: normalizedCode,
      description: input.description ?? null,
      discountType: input.discountType,
      discountValue: input.discountValue,
      minOrderAmount: input.minOrderAmount ?? 0,
      maxDiscountAmount: input.maxDiscountAmount ?? null,
      usageLimit: input.usageLimit ?? null,
      perUserLimit: input.perUserLimit ?? null,
      isActive: input.isActive ?? true,
      startsAt,
      expiresAt,
    })
    .returning();

  return created;
}

export async function updateVoucher(
  voucherId: number,
  input: UpdateVoucherInput
) {
  const [existing] = await db
    .select()
    .from(vouchers)
    .where(eq(vouchers.id, voucherId))
    .limit(1);

  if (!existing) {
    throw new AppError("Voucher tidak ditemukan", 404);
  }

  const nextType = input.discountType ?? existing.discountType;
  const nextValue = input.discountValue ?? existing.discountValue;
  if (nextType === "percentage" && nextValue > 100) {
    throw new AppError("Diskon persentase maksimal 100%", 400);
  }

  const parsedStartsAt = parseOptionalDate(input.startsAt);
  const parsedExpiresAt = parseOptionalDate(input.expiresAt);
  const finalStartsAt =
    parsedStartsAt !== undefined ? parsedStartsAt : existing.startsAt;
  const finalExpiresAt =
    parsedExpiresAt !== undefined ? parsedExpiresAt : existing.expiresAt;

  if (finalStartsAt && finalExpiresAt && finalExpiresAt <= finalStartsAt) {
    throw new AppError(
      "Tanggal kedaluwarsa harus lebih besar dari tanggal mulai",
      400
    );
  }

  const [updated] = await db
    .update(vouchers)
    .set({
      ...(input.code !== undefined
        ? { code: input.code.trim().toUpperCase() }
        : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.discountType !== undefined
        ? { discountType: input.discountType }
        : {}),
      ...(input.discountValue !== undefined
        ? { discountValue: input.discountValue }
        : {}),
      ...(input.minOrderAmount !== undefined
        ? { minOrderAmount: input.minOrderAmount }
        : {}),
      ...(input.maxDiscountAmount !== undefined
        ? { maxDiscountAmount: input.maxDiscountAmount }
        : {}),
      ...(input.usageLimit !== undefined
        ? { usageLimit: input.usageLimit }
        : {}),
      ...(input.perUserLimit !== undefined
        ? { perUserLimit: input.perUserLimit }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(parsedStartsAt !== undefined ? { startsAt: parsedStartsAt } : {}),
      ...(parsedExpiresAt !== undefined ? { expiresAt: parsedExpiresAt } : {}),
      updatedAt: new Date(),
    })
    .where(eq(vouchers.id, voucherId))
    .returning();

  return updated;
}

export async function deleteVoucher(voucherId: number) {
  const [deleted] = await db
    .delete(vouchers)
    .where(eq(vouchers.id, voucherId))
    .returning();

  if (!deleted) {
    throw new AppError("Voucher tidak ditemukan", 404);
  }
  return deleted;
}
