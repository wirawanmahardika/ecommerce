import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "@/src/modules/auth/schema";
import { products, productVariants } from "@/src/modules/catalog/schema";
import { vouchers } from "@/src/modules/vouchers/schema";

export interface OrderReturnItemSnapshot {
  orderItemId: number;
  productId: number;
  variantId: number | null;
  productName: string;
  variantName: string | null;
  quantity: number;
  unitPrice: number;
  refundSubtotal: number;
}

export const orderStatusEnum = pgEnum("order_status", [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cod",
  "transfer",
  "qris",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "unpaid",
  "waiting_verification",
  "paid",
  "rejected",
]);

export const orderReturnStatusEnum = pgEnum("order_return_status", [
  "requested",
  "approved",
  "rejected",
  "refunded",
]);

export const orderReturnTypeEnum = pgEnum("order_return_type", [
  "return_refund",
  "refund_only",
]);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    voucherId: integer("voucher_id").references(() => vouchers.id, {
      onDelete: "set null",
    }),
    voucherCode: varchar("voucher_code", { length: 50 }),
    discountAmount: integer("discount_amount").notNull().default(0),
    status: orderStatusEnum("status").notNull().default("pending"),
    paymentMethod: paymentMethodEnum("payment_method").notNull().default("cod"),
    paymentStatus: paymentStatusEnum("payment_status")
      .notNull()
      .default("unpaid"),
    paymentProofUrl: text("payment_proof_url"),
    paymentExpiresAt: timestamp("payment_expires_at"),
    paymentVerifiedAt: timestamp("payment_verified_at"),
    paymentNote: text("payment_note"),
    subtotal: integer("subtotal").notNull(),
    shippingFee: integer("shipping_fee").notNull().default(15000),
    shippingService: varchar("shipping_service", { length: 40 })
      .notNull()
      .default("reguler"),
    shippingServiceLabel: varchar("shipping_service_label", { length: 120 }),
    shippingZone: varchar("shipping_zone", { length: 40 }),
    shippingWeightGrams: integer("shipping_weight_grams").notNull().default(500),
    totalAmount: integer("total_amount").notNull(),
    shippingAddress: text("shipping_address").notNull(),
    buyerNote: text("buyer_note"),
    courier: varchar("courier", { length: 60 }),
    trackingNumber: varchar("tracking_number", { length: 120 }),
    deliveredAt: timestamp("delivered_at"),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("orders_user_created_idx").on(table.userId, table.createdAt),
    index("orders_status_idx").on(table.status),
    index("orders_payment_status_idx").on(table.paymentStatus),
    index("orders_is_archived_idx").on(table.isArchived),
    index("orders_expiry_sweep_idx").on(
      table.status,
      table.paymentStatus,
      table.paymentExpiresAt
    ),
    index("orders_autocomplete_sweep_idx").on(table.status, table.deliveredAt),
  ]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    variantId: integer("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    productName: varchar("product_name", { length: 255 }).notNull().default(""),
    productImageUrl: text("product_image_url"),
    variantName: varchar("variant_name", { length: 160 }),
    variantSku: varchar("variant_sku", { length: 100 }),
    quantity: integer("quantity").notNull(),
    unitPrice: integer("unit_price").notNull(),
    totalPrice: integer("total_price").notNull(),
  },
  (table) => [
    index("order_items_order_id_idx").on(table.orderId),
    index("order_items_product_id_idx").on(table.productId),
    index("order_items_variant_id_idx").on(table.variantId),
  ]
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: orderStatusEnum("status").notNull(),
    note: text("note"),
    actorId: uuid("actor_id"),
    actorName: varchar("actor_name", { length: 120 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("order_status_history_order_created_idx").on(
      table.orderId,
      table.createdAt
    ),
  ]
);

export const orderReturns = pgTable(
  "order_returns",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    type: orderReturnTypeEnum("type").notNull().default("return_refund"),
    reason: varchar("reason", { length: 120 }).notNull(),
    description: text("description").notNull(),
    evidenceUrl: text("evidence_url"),
    items: jsonb("items").$type<OrderReturnItemSnapshot[]>(),
    refundAmount: integer("refund_amount").notNull(),
    returnCourier: varchar("return_courier", { length: 60 }),
    returnTrackingNumber: varchar("return_tracking_number", { length: 120 }),
    refundBankName: varchar("refund_bank_name", { length: 60 }),
    refundAccountNumber: varchar("refund_account_number", { length: 60 }),
    refundAccountHolder: varchar("refund_account_holder", { length: 120 }),
    stockRestored: boolean("stock_restored").notNull().default(false),
    status: orderReturnStatusEnum("status").notNull().default("requested"),
    adminNote: text("admin_note"),
    resolvedAt: timestamp("resolved_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("order_returns_user_id_idx").on(table.userId),
    index("order_returns_status_idx").on(table.status),
  ]
);
