import { describe, expect, test } from "bun:test";
import {
  assertVoucherEligible,
  calculateVoucherDiscount,
  voucherSchema,
  type VoucherRecord,
} from "@/src/modules/vouchers";
import { signupSchema } from "@/src/modules/auth";
import { checkoutSchema } from "@/src/modules/orders";
import { AppError } from "@/src/shared/lib/response";

function makeVoucher(overrides: Partial<VoucherRecord> = {}): VoucherRecord {
  const now = new Date();
  return {
    id: 1,
    code: "HEMAT20",
    description: "Diskon 20%",
    discountType: "percentage",
    discountValue: 20,
    minOrderAmount: 100000,
    maxDiscountAmount: 50000,
    usageLimit: 10,
    usedCount: 0,
    perUserLimit: 1,
    isActive: true,
    startsAt: null,
    expiresAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("voucher domain logic", () => {
  test("calculateVoucherDiscount handles percentage with maxDiscountAmount cap", () => {
    const voucher = makeVoucher({
      discountType: "percentage",
      discountValue: 20,
      maxDiscountAmount: 50000,
    });

    expect(calculateVoucherDiscount(voucher, 100000)).toBe(20000);
    expect(calculateVoucherDiscount(voucher, 500000)).toBe(50000); // capped
    expect(calculateVoucherDiscount(voucher, 0)).toBe(0);
  });

  test("calculateVoucherDiscount handles fixed discount and never exceeds subtotal", () => {
    const voucher = makeVoucher({
      discountType: "fixed",
      discountValue: 75000,
      maxDiscountAmount: null,
    });

    expect(calculateVoucherDiscount(voucher, 200000)).toBe(75000);
    expect(calculateVoucherDiscount(voucher, 50000)).toBe(50000);
  });

  test("assertVoucherEligible enforces active, date window, quota, and minOrderAmount", () => {
    const now = new Date("2026-12-21T12:00:00Z");

    expect(() =>
      assertVoucherEligible(makeVoucher({ isActive: false }), 200000, now)
    ).toThrow(AppError);

    expect(() =>
      assertVoucherEligible(
        makeVoucher({ startsAt: new Date("2026-12-22T00:00:00Z") }),
        200000,
        now
      )
    ).toThrow("belum mulai berlaku");

    expect(() =>
      assertVoucherEligible(
        makeVoucher({ expiresAt: new Date("2026-12-20T00:00:00Z") }),
        200000,
        now
      )
    ).toThrow("sudah kedaluwarsa");

    expect(() =>
      assertVoucherEligible(
        makeVoucher({ usageLimit: 5, usedCount: 5 }),
        200000,
        now
      )
    ).toThrow("sudah habis");

    expect(() =>
      assertVoucherEligible(makeVoucher({ minOrderAmount: 150000 }), 100000, now)
    ).toThrow("Minimal belanja");

    expect(() =>
      assertVoucherEligible(makeVoucher({ minOrderAmount: 150000 }), 150000, now)
    ).not.toThrow();
  });
});

describe("domain Zod validators", () => {
  test("voucherSchema rejects percentage > 100 and expiresAt <= startsAt", () => {
    const tooHigh = voucherSchema.safeParse({
      code: "PROMO150",
      discountType: "percentage",
      discountValue: 150,
      minOrderAmount: 0,
    });
    expect(tooHigh.success).toBe(false);

    const badDates = voucherSchema.safeParse({
      code: "PROMO10",
      discountType: "percentage",
      discountValue: 10,
      minOrderAmount: 0,
      startsAt: "2026-12-25T00:00:00Z",
      expiresAt: "2026-12-20T00:00:00Z",
    });
    expect(badDates.success).toBe(false);
  });

  test("signupSchema enforces strong password and normalizes WhatsApp number", () => {
    const weakPass = signupSchema.safeParse({
      fullname: "Budi Santoso",
      username: "budisantoso",
      email: "budi@example.com",
      whatsappNumber: "081234567890",
      password: "password", // missing uppercase and digit
    });
    expect(weakPass.success).toBe(false);

    const valid = signupSchema.safeParse({
      fullname: "Budi Santoso",
      username: "budisantoso",
      email: "budi@example.com",
      whatsappNumber: "0812-3456-7890",
      password: "Password123",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.whatsappNumber).toBe("6281234567890");
    }
  });

  test("checkoutSchema requires saved addressId or shippingAddress >= 5 chars", () => {
    const missingAddress = checkoutSchema.safeParse({
      paymentMethod: "cod",
    });
    expect(missingAddress.success).toBe(false);

    const invalidProvince = checkoutSchema.safeParse({
      shippingAddress: "Jl. Sudirman No. 10, Jakarta",
      shippingProvince: "Provinsi Fiktif",
      paymentMethod: "transfer",
    });
    expect(invalidProvince.success).toBe(false);

    const valid = checkoutSchema.safeParse({
      shippingAddress: "Jl. Sudirman No. 10, Jakarta",
      shippingProvince: "DKI Jakarta",
      shippingService: "reguler",
      paymentMethod: "qris",
    });
    expect(valid.success).toBe(true);
  });
});
