import { SQL } from "bun";
import { defineRelations } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import {
  DEV_DEFAULTS,
  getServerEnv,
  isBuildPhase,
} from "@/src/shared/lib/env";
import * as schema from "./schema";

export const relations = defineRelations(schema, (r) => ({
  users: {
    orders: r.many.orders(),
    cartItems: r.many.cartItems(),
    wishlistItems: r.many.wishlistItems(),
    addresses: r.many.userAddresses(),
    reviews: r.many.productReviews(),
    sessions: r.many.sessions(),
    authTokens: r.many.authTokens(),
    notifications: r.many.notifications(),
    orderReturns: r.many.orderReturns(),
    voucherRedemptions: r.many.voucherRedemptions(),
    whatsappOtps: r.many.whatsappOtps(),
  },
  sessions: {
    user: r.one.users({
      from: r.sessions.userId,
      to: r.users.id,
    }),
  },
  authTokens: {
    user: r.one.users({
      from: r.authTokens.userId,
      to: r.users.id,
    }),
  },
  admins: {
    sessions: r.many.adminSessions(),
  },
  adminSessions: {
    admin: r.one.admins({
      from: r.adminSessions.adminId,
      to: r.admins.id,
    }),
  },
  userAddresses: {
    user: r.one.users({
      from: r.userAddresses.userId,
      to: r.users.id,
    }),
  },
  vouchers: {
    orders: r.many.orders(),
    redemptions: r.many.voucherRedemptions(),
  },
  voucherRedemptions: {
    voucher: r.one.vouchers({
      from: r.voucherRedemptions.voucherId,
      to: r.vouchers.id,
    }),
    user: r.one.users({
      from: r.voucherRedemptions.userId,
      to: r.users.id,
    }),
  },
  brands: {
    products: r.many.products(),
  },
  categories: {
    parent: r.one.categories({
      from: r.categories.parentId,
      to: r.categories.id,
      alias: "category_hierarchy",
    }),
    children: r.many.categories({
      alias: "category_hierarchy",
    }),
    products: r.many.products(),
  },
  products: {
    brand: r.one.brands({
      from: r.products.brandId,
      to: r.brands.id,
    }),
    category: r.one.categories({
      from: r.products.categoryId,
      to: r.categories.id,
    }),
    images: r.many.productImages(),
    variants: r.many.productVariants(),
    orderItems: r.many.orderItems(),
    cartItems: r.many.cartItems(),
    wishlistItems: r.many.wishlistItems(),
    reviews: r.many.productReviews(),
  },
  productImages: {
    product: r.one.products({
      from: r.productImages.productId,
      to: r.products.id,
    }),
  },
  productVariants: {
    product: r.one.products({
      from: r.productVariants.productId,
      to: r.products.id,
    }),
    cartItems: r.many.cartItems(),
    orderItems: r.many.orderItems(),
  },
  cartItems: {
    user: r.one.users({
      from: r.cartItems.userId,
      to: r.users.id,
    }),
    product: r.one.products({
      from: r.cartItems.productId,
      to: r.products.id,
    }),
    variant: r.one.productVariants({
      from: r.cartItems.variantId,
      to: r.productVariants.id,
    }),
  },
  wishlistItems: {
    user: r.one.users({
      from: r.wishlistItems.userId,
      to: r.users.id,
    }),
    product: r.one.products({
      from: r.wishlistItems.productId,
      to: r.products.id,
    }),
  },
  orders: {
    user: r.one.users({
      from: r.orders.userId,
      to: r.users.id,
    }),
    voucher: r.one.vouchers({
      from: r.orders.voucherId,
      to: r.vouchers.id,
    }),
    items: r.many.orderItems(),
    reviews: r.many.productReviews(),
    statusHistory: r.many.orderStatusHistory(),
    returnRequest: r.one.orderReturns({
      from: r.orders.id,
      to: r.orderReturns.orderId,
    }),
  },
  orderItems: {
    order: r.one.orders({
      from: r.orderItems.orderId,
      to: r.orders.id,
    }),
    product: r.one.products({
      from: r.orderItems.productId,
      to: r.products.id,
    }),
    variant: r.one.productVariants({
      from: r.orderItems.variantId,
      to: r.productVariants.id,
    }),
  },
  productReviews: {
    product: r.one.products({
      from: r.productReviews.productId,
      to: r.products.id,
    }),
    user: r.one.users({
      from: r.productReviews.userId,
      to: r.users.id,
    }),
    order: r.one.orders({
      from: r.productReviews.orderId,
      to: r.orders.id,
    }),
  },
  orderStatusHistory: {
    order: r.one.orders({
      from: r.orderStatusHistory.orderId,
      to: r.orders.id,
    }),
  },
  orderReturns: {
    order: r.one.orders({
      from: r.orderReturns.orderId,
      to: r.orders.id,
    }),
    user: r.one.users({
      from: r.orderReturns.userId,
      to: r.users.id,
    }),
  },
  notifications: {
    user: r.one.users({
      from: r.notifications.userId,
      to: r.users.id,
    }),
  },
  adminAuditLogs: {
    admin: r.one.admins({
      from: r.adminAuditLogs.adminId,
      to: r.admins.id,
    }),
  },
  whatsappOtps: {
    user: r.one.users({
      from: r.whatsappOtps.userId,
      to: r.users.id,
    }),
  },
}));

// Saat `next build`, secret runtime boleh belum ada (koneksi dibuat lazy oleh Bun SQL).
// Di runtime production, getServerEnv() gagal cepat bila DATABASE_URL kosong.
const databaseUrl = isBuildPhase
  ? (process.env.DATABASE_URL ?? DEV_DEFAULTS.DATABASE_URL)
  : getServerEnv().DATABASE_URL;

const globalForDb = globalThis as unknown as {
  sql: SQL | undefined;
};

const sql = globalForDb.sql ?? new SQL(databaseUrl);

if (process.env.NODE_ENV !== "production") {
  globalForDb.sql = sql;
}

export const db = drizzle({ client: sql, relations });
export type DbClient = typeof db;
export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type DbExecutor = DbClient | DbTransaction;
