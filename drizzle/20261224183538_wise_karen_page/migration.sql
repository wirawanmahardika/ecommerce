CREATE TYPE "auth_token_purpose" AS ENUM('password_reset', 'email_verification');--> statement-breakpoint
CREATE TYPE "media_owner_type" AS ENUM('user', 'admin');--> statement-breakpoint
CREATE TYPE "notification_audience" AS ENUM('customer', 'admin');--> statement-breakpoint
CREATE TYPE "order_return_status" AS ENUM('requested', 'approved', 'rejected', 'refunded');--> statement-breakpoint
CREATE TYPE "order_return_type" AS ENUM('return_refund', 'refund_only');--> statement-breakpoint
CREATE TYPE "order_status" AS ENUM('pending', 'processing', 'shipped', 'delivered', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "payment_method" AS ENUM('cod', 'transfer', 'qris');--> statement-breakpoint
CREATE TYPE "payment_status" AS ENUM('unpaid', 'waiting_verification', 'paid', 'rejected');--> statement-breakpoint
CREATE TYPE "voucher_discount_type" AS ENUM('percentage', 'fixed');--> statement-breakpoint
CREATE TABLE "admin_audit_logs" (
	"id" serial PRIMARY KEY,
	"admin_id" uuid,
	"admin_username" varchar(50) NOT NULL,
	"action" varchar(80) NOT NULL,
	"target_type" varchar(50) NOT NULL,
	"target_id" varchar(100),
	"details" jsonb,
	"ip_address" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"admin_id" uuid NOT NULL,
	"token_hash" varchar(64) NOT NULL UNIQUE,
	"expires_at" timestamp NOT NULL,
	"revoked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"email" varchar(255) NOT NULL UNIQUE,
	"fullname" varchar(255) NOT NULL,
	"username" varchar(50) NOT NULL UNIQUE,
	"password" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"purpose" "auth_token_purpose" NOT NULL,
	"token_hash" varchar(64) NOT NULL UNIQUE,
	"expires_at" timestamp NOT NULL,
	"used_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "brands" (
	"id" serial PRIMARY KEY,
	"name" varchar(120) NOT NULL UNIQUE,
	"slug" varchar(140) NOT NULL UNIQUE,
	"logo_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cart_items" (
	"id" serial PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"product_id" integer NOT NULL,
	"variant_id" integer,
	"quantity" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" serial PRIMARY KEY,
	"parent_id" integer,
	"name" varchar(120) NOT NULL UNIQUE,
	"slug" varchar(140) NOT NULL UNIQUE,
	"image_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_uploads" (
	"key" varchar(255) PRIMARY KEY,
	"folder" varchar(32) NOT NULL,
	"owner_type" "media_owner_type" NOT NULL,
	"owner_id" uuid NOT NULL,
	"mime_type" varchar(32) NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY,
	"audience" "notification_audience" DEFAULT 'customer'::"notification_audience" NOT NULL,
	"user_id" uuid,
	"order_id" integer,
	"title" varchar(160) NOT NULL,
	"message" text NOT NULL,
	"link" varchar(255),
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" serial PRIMARY KEY,
	"order_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"variant_id" integer,
	"product_name" varchar(255) DEFAULT '' NOT NULL,
	"product_image_url" text,
	"variant_name" varchar(160),
	"variant_sku" varchar(100),
	"quantity" integer NOT NULL,
	"unit_price" integer NOT NULL,
	"total_price" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_returns" (
	"id" serial PRIMARY KEY,
	"order_id" integer NOT NULL UNIQUE,
	"user_id" uuid NOT NULL,
	"type" "order_return_type" DEFAULT 'return_refund'::"order_return_type" NOT NULL,
	"reason" varchar(120) NOT NULL,
	"description" text NOT NULL,
	"evidence_url" text,
	"items" jsonb,
	"refund_amount" integer NOT NULL,
	"return_courier" varchar(60),
	"return_tracking_number" varchar(120),
	"refund_bank_name" varchar(60),
	"refund_account_number" varchar(60),
	"refund_account_holder" varchar(120),
	"stock_restored" boolean DEFAULT false NOT NULL,
	"status" "order_return_status" DEFAULT 'requested'::"order_return_status" NOT NULL,
	"admin_note" text,
	"resolved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_status_history" (
	"id" serial PRIMARY KEY,
	"order_id" integer NOT NULL,
	"status" "order_status" NOT NULL,
	"note" text,
	"actor_id" uuid,
	"actor_name" varchar(120),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"voucher_id" integer,
	"voucher_code" varchar(50),
	"discount_amount" integer DEFAULT 0 NOT NULL,
	"status" "order_status" DEFAULT 'pending'::"order_status" NOT NULL,
	"payment_method" "payment_method" DEFAULT 'cod'::"payment_method" NOT NULL,
	"payment_status" "payment_status" DEFAULT 'unpaid'::"payment_status" NOT NULL,
	"payment_proof_url" text,
	"payment_expires_at" timestamp,
	"payment_verified_at" timestamp,
	"payment_note" text,
	"subtotal" integer NOT NULL,
	"shipping_fee" integer DEFAULT 15000 NOT NULL,
	"shipping_service" varchar(40) DEFAULT 'reguler' NOT NULL,
	"shipping_service_label" varchar(120),
	"shipping_zone" varchar(40),
	"shipping_weight_grams" integer DEFAULT 500 NOT NULL,
	"total_amount" integer NOT NULL,
	"shipping_address" text NOT NULL,
	"buyer_note" text,
	"courier" varchar(60),
	"tracking_number" varchar(120),
	"delivered_at" timestamp,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_images" (
	"id" serial PRIMARY KEY,
	"product_id" integer NOT NULL,
	"url" text NOT NULL,
	"alt" varchar(255),
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_reviews" (
	"id" serial PRIMARY KEY,
	"product_id" integer NOT NULL,
	"user_id" uuid NOT NULL,
	"order_id" integer NOT NULL,
	"rating" integer NOT NULL,
	"comment" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_variants" (
	"id" serial PRIMARY KEY,
	"product_id" integer NOT NULL,
	"sku" varchar(100) NOT NULL UNIQUE,
	"name" varchar(160) NOT NULL,
	"attributes" jsonb DEFAULT '{}' NOT NULL,
	"price" integer NOT NULL,
	"stock" integer DEFAULT 0 NOT NULL,
	"weight_grams" integer,
	"image_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY,
	"brand_id" integer NOT NULL,
	"category_id" integer NOT NULL,
	"name" varchar(255) NOT NULL,
	"slug" varchar(280) NOT NULL UNIQUE,
	"description" text,
	"price" integer NOT NULL,
	"stock" integer DEFAULT 0 NOT NULL,
	"weight_grams" integer DEFAULT 500 NOT NULL,
	"rating" numeric(2,1) DEFAULT '5.0',
	"image_url" text,
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" varchar(128) PRIMARY KEY,
	"count" integer DEFAULT 1 NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"token_hash" varchar(64) NOT NULL UNIQUE,
	"expires_at" timestamp NOT NULL,
	"revoked_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "store_settings" (
	"id" integer PRIMARY KEY DEFAULT 1,
	"store_name" varchar(120) DEFAULT 'TokoSedia' NOT NULL,
	"store_tagline" varchar(160) DEFAULT 'Fashion & E-Commerce' NOT NULL,
	"store_description" text DEFAULT 'Destinasi fashion modern dengan koleksi pilihan, pembayaran COD, Transfer Bank, & QRIS, serta pengiriman cepat ke seluruh Indonesia.' NOT NULL,
	"logo_url" text,
	"contact_email" varchar(160) DEFAULT 'support@tokosedia.com' NOT NULL,
	"contact_phone" varchar(40) DEFAULT '+62 812-3456-7890' NOT NULL,
	"whatsapp_number" varchar(40) DEFAULT '' NOT NULL,
	"store_address" text DEFAULT '' NOT NULL,
	"instagram_url" text DEFAULT '' NOT NULL,
	"tiktok_url" text DEFAULT '' NOT NULL,
	"hero_badge" varchar(120) DEFAULT 'Koleksi Fashion Terbaru 2026' NOT NULL,
	"hero_title" varchar(160) DEFAULT 'Temukan Gaya Fashion Impianmu' NOT NULL,
	"hero_subtitle" text DEFAULT 'Belanja sneakers, pakaian, dan aksesoris original dengan pilihan pembayaran fleksibel via COD, Transfer Bank, atau QRIS.' NOT NULL,
	"hero_image_url" text,
	"shipping_fee" integer DEFAULT 15000 NOT NULL,
	"shipping_config" jsonb DEFAULT '{"freeShippingMinSubtotal":0,"zoneRates":{"jawa_bali":12000,"sumatera":18000,"kalimantan":21000,"sulawesi_nusa":24000,"maluku_papua":34000}}' NOT NULL,
	"payment_expiry_hours" integer DEFAULT 24 NOT NULL,
	"auto_complete_days" integer DEFAULT 3 NOT NULL,
	"return_window_days" integer DEFAULT 7 NOT NULL,
	"bank_accounts" jsonb DEFAULT '[{"bankName":"BCA","accountNumber":"1234-5678-90","accountHolder":"TokoSedia Official"},{"bankName":"Mandiri","accountNumber":"9876-5432-10","accountHolder":"TokoSedia Official"}]' NOT NULL,
	"qris_merchant_name" varchar(160) DEFAULT 'TokoSedia Official' NOT NULL,
	"qris_nmid" varchar(80) DEFAULT 'ID1026001234567' NOT NULL,
	"qris_image_url" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_addresses" (
	"id" serial PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"label" varchar(60) NOT NULL,
	"recipient_name" varchar(120) NOT NULL,
	"phone" varchar(30) NOT NULL,
	"address_line" text NOT NULL,
	"province" varchar(100) DEFAULT '' NOT NULL,
	"city" varchar(100) NOT NULL,
	"district" varchar(100) DEFAULT '' NOT NULL,
	"postal_code" varchar(20) NOT NULL,
	"maps_url" text,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"email" varchar(255) NOT NULL UNIQUE,
	"fullname" varchar(255) NOT NULL,
	"username" varchar(50) NOT NULL UNIQUE,
	"avatar_url" text,
	"password" text NOT NULL,
	"email_validated" boolean DEFAULT false NOT NULL,
	"whatsapp_number" varchar(20),
	"whatsapp_verified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voucher_redemptions" (
	"id" serial PRIMARY KEY,
	"voucher_id" integer NOT NULL,
	"user_id" uuid NOT NULL,
	"used_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vouchers" (
	"id" serial PRIMARY KEY,
	"code" varchar(50) NOT NULL UNIQUE,
	"description" text,
	"discount_type" "voucher_discount_type" NOT NULL,
	"discount_value" integer NOT NULL,
	"min_order_amount" integer DEFAULT 0 NOT NULL,
	"max_discount_amount" integer,
	"usage_limit" integer,
	"per_user_limit" integer,
	"used_count" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"starts_at" timestamp,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "whatsapp_auth_state" (
	"key" varchar(255) PRIMARY KEY,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "whatsapp_otps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"phone_number" varchar(20) NOT NULL,
	"code_hash" varchar(64) NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wishlist_items" (
	"id" serial PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"product_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "admin_audit_logs_created_at_idx" ON "admin_audit_logs" ("created_at");--> statement-breakpoint
CREATE INDEX "admin_audit_logs_action_idx" ON "admin_audit_logs" ("action","created_at");--> statement-breakpoint
CREATE INDEX "admin_audit_logs_admin_idx" ON "admin_audit_logs" ("admin_id","created_at");--> statement-breakpoint
CREATE INDEX "admin_sessions_admin_id_idx" ON "admin_sessions" ("admin_id");--> statement-breakpoint
CREATE INDEX "auth_tokens_user_purpose_idx" ON "auth_tokens" ("user_id","purpose");--> statement-breakpoint
CREATE INDEX "cart_user_product_variant_idx" ON "cart_items" ("user_id","product_id","variant_id");--> statement-breakpoint
CREATE INDEX "categories_parent_id_idx" ON "categories" ("parent_id");--> statement-breakpoint
CREATE INDEX "media_uploads_owner_idx" ON "media_uploads" ("owner_type","owner_id","created_at");--> statement-breakpoint
CREATE INDEX "notifications_user_read_idx" ON "notifications" ("user_id","is_read","created_at");--> statement-breakpoint
CREATE INDEX "notifications_audience_read_idx" ON "notifications" ("audience","is_read","created_at");--> statement-breakpoint
CREATE INDEX "order_items_order_id_idx" ON "order_items" ("order_id");--> statement-breakpoint
CREATE INDEX "order_items_product_id_idx" ON "order_items" ("product_id");--> statement-breakpoint
CREATE INDEX "order_items_variant_id_idx" ON "order_items" ("variant_id");--> statement-breakpoint
CREATE INDEX "order_returns_user_id_idx" ON "order_returns" ("user_id");--> statement-breakpoint
CREATE INDEX "order_returns_status_idx" ON "order_returns" ("status");--> statement-breakpoint
CREATE INDEX "order_status_history_order_created_idx" ON "order_status_history" ("order_id","created_at");--> statement-breakpoint
CREATE INDEX "orders_user_created_idx" ON "orders" ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" ("status");--> statement-breakpoint
CREATE INDEX "orders_payment_status_idx" ON "orders" ("payment_status");--> statement-breakpoint
CREATE INDEX "orders_is_archived_idx" ON "orders" ("is_archived");--> statement-breakpoint
CREATE INDEX "orders_expiry_sweep_idx" ON "orders" ("status","payment_status","payment_expires_at");--> statement-breakpoint
CREATE INDEX "orders_autocomplete_sweep_idx" ON "orders" ("status","delivered_at");--> statement-breakpoint
CREATE INDEX "product_images_product_sort_idx" ON "product_images" ("product_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "product_reviews_order_product_user_idx" ON "product_reviews" ("order_id","product_id","user_id");--> statement-breakpoint
CREATE INDEX "product_reviews_product_created_idx" ON "product_reviews" ("product_id","created_at");--> statement-breakpoint
CREATE INDEX "product_variants_product_id_idx" ON "product_variants" ("product_id");--> statement-breakpoint
CREATE INDEX "products_brand_id_idx" ON "products" ("brand_id");--> statement-breakpoint
CREATE INDEX "products_category_id_idx" ON "products" ("category_id");--> statement-breakpoint
CREATE INDEX "products_price_idx" ON "products" ("price");--> statement-breakpoint
CREATE INDEX "products_is_featured_idx" ON "products" ("is_featured");--> statement-breakpoint
CREATE INDEX "products_is_active_idx" ON "products" ("is_active");--> statement-breakpoint
CREATE INDEX "products_created_at_idx" ON "products" ("created_at");--> statement-breakpoint
CREATE INDEX "rate_limits_reset_at_idx" ON "rate_limits" ("reset_at");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" ("user_id");--> statement-breakpoint
CREATE INDEX "user_addresses_user_id_idx" ON "user_addresses" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "voucher_redemptions_voucher_user_idx" ON "voucher_redemptions" ("voucher_id","user_id");--> statement-breakpoint
CREATE INDEX "vouchers_is_active_idx" ON "vouchers" ("is_active");--> statement-breakpoint
CREATE INDEX "whatsapp_otps_user_id_idx" ON "whatsapp_otps" ("user_id");--> statement-breakpoint
CREATE INDEX "whatsapp_otps_expires_at_idx" ON "whatsapp_otps" ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "wishlist_user_product_idx" ON "wishlist_items" ("user_id","product_id");--> statement-breakpoint
CREATE INDEX "wishlist_user_created_idx" ON "wishlist_items" ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_admin_id_admins_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_admin_id_admins_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admins"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_variant_id_product_variants_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_variant_id_product_variants_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "order_returns" ADD CONSTRAINT "order_returns_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_voucher_id_vouchers_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "vouchers"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product_reviews" ADD CONSTRAINT "product_reviews_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product_reviews" ADD CONSTRAINT "product_reviews_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product_reviews" ADD CONSTRAINT "product_reviews_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_brand_id_brands_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brands"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_addresses" ADD CONSTRAINT "user_addresses_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "voucher_redemptions" ADD CONSTRAINT "voucher_redemptions_voucher_id_vouchers_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "vouchers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "voucher_redemptions" ADD CONSTRAINT "voucher_redemptions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "whatsapp_otps" ADD CONSTRAINT "whatsapp_otps_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_items_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;