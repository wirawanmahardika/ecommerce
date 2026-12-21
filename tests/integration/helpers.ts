import { sql } from "drizzle-orm";
import { db } from "@/src/shared/db";

/**
 * Menghasilkan suffix unik untuk data test agar tidak bentrok dengan data nyata.
 */
export function uniqueTestTag(prefix = "test"): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

/**
 * Menghasilkan nomor WA unik (13 digit, awalan 62899) khusus data test.
 */
export function uniqueTestPhone(): string {
  const tail = String(Date.now()).slice(-7) + String(Math.floor(Math.random() * 90 + 10));
  return `62899${tail}`;
}

/**
 * Mengecek apakah PostgreSQL dapat dijangkau.
 */
export async function isDatabaseReachable(): Promise<boolean> {
  try {
    await db.execute(sql`SELECT 1`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Menghapus order test beserta relasi anaknya secara aman berdasarkan ID spesifik.
 */
export async function cleanupTestOrders(orderIds: number[]) {
  for (const id of orderIds) {
    await db.execute(sql`DELETE FROM order_returns WHERE order_id = ${id}`);
    await db.execute(sql`DELETE FROM order_status_history WHERE order_id = ${id}`);
    await db.execute(sql`DELETE FROM notifications WHERE order_id = ${id}`);
    await db.execute(sql`DELETE FROM order_items WHERE order_id = ${id}`);
    await db.execute(sql`DELETE FROM orders WHERE id = ${id}`);
  }
}

export async function cleanupTestUsers(userIds: string[]) {
  for (const id of userIds) {
    await db.execute(sql`DELETE FROM voucher_redemptions WHERE user_id = ${id}`);
    await db.execute(sql`DELETE FROM notifications WHERE user_id = ${id}`);
    await db.execute(sql`DELETE FROM cart_items WHERE user_id = ${id}`);
    await db.execute(sql`DELETE FROM sessions WHERE user_id = ${id}`);
    await db.execute(sql`DELETE FROM auth_tokens WHERE user_id = ${id}`);
    await db.execute(sql`DELETE FROM users WHERE id = ${id}`);
  }
}

export async function cleanupTestProducts(productIds: number[]) {
  for (const id of productIds) {
    await db.execute(sql`DELETE FROM cart_items WHERE product_id = ${id}`);
    await db.execute(sql`DELETE FROM product_variants WHERE product_id = ${id}`);
    await db.execute(sql`DELETE FROM product_images WHERE product_id = ${id}`);
    await db.execute(sql`DELETE FROM products WHERE id = ${id}`);
  }
}

export async function cleanupTestVouchers(voucherIds: number[]) {
  for (const id of voucherIds) {
    await db.execute(sql`DELETE FROM voucher_redemptions WHERE voucher_id = ${id}`);
    await db.execute(sql`DELETE FROM vouchers WHERE id = ${id}`);
  }
}

export async function cleanupTestBrandByName(name: string) {
  await db.execute(sql`DELETE FROM brands WHERE name = ${name}`);
}

export async function cleanupTestCategoryByName(name: string) {
  await db.execute(sql`DELETE FROM categories WHERE name = ${name}`);
}
