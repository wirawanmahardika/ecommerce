# Project Rules — TokoSedia E-Commerce

## Architecture: Modular Monolith + Feature-Based
- Detailed strict taxonomy, forbidden file names, 400-line file size limit, and dependency rules are defined in [`.agents/rules/modular-monolith.md`](.agents/rules/modular-monolith.md). Follow those rules whenever creating, refactoring, or reviewing files inside `src/modules/` and `app/`.
- `app/` is a **thin routing shell** (Next.js App Router pages and `app/api/**/route.ts`). Keep API handlers thin: auth check, Zod validation, module service call, response formatting.
- Business domains live in `src/modules/<module>/` with uniform anatomy:
  - `schema.ts`: Drizzle tables owned exclusively by this module.
  - `validators.ts`: Zod schemas for this module.
  - `service.ts` (or `*.service.ts`): Business logic and DB queries for this module.
  - `components/`: Feature-specific UI components (exported via `client.ts`).
  - `index.ts`: **Server/Domain Public API** — the only entry point for other modules and `app/api/**`.
  - `client.ts`: **Client UI Public API** — used by Client Components in `app/**` so server-only code (`bun`, `next/headers`, `drizzle-orm`) never leaks into client bundles.
- **Module Boundaries (enforced by ESLint `no-restricted-imports`)**:
  - Never deep-import `@/src/modules/<module>/*` (except `@/src/modules/<module>/client`, and `schema.ts` files referencing FK targets).
  - Never import `@/src/shared/db/schema` outside `src/shared/db/**`; each module queries only its own `./schema.ts` and calls other modules' public functions (passing `tx` for cross-module atomic transactions).
  - `src/shared/` (`db/`, `lib/`, `ui/`, `layouts/`) is strictly cross-cutting and domain-agnostic; it must not import from `src/modules/` (except `src/shared/db/schema.ts` and `src/shared/db/seed.ts`).

### Module Map
| Module | Owned Tables | Key Public Exports |
| --- | --- | --- |
| `src/modules/auth` | `users`, `admins`, `sessions`, `admin_sessions`, `auth_tokens` | `requireAuth`, `requireAdmin`, `requireAnyActor`, `getSessionUser`, `getAdminSessionUser`, `setSessionCookie`, `setAdminSessionCookie`, `clearSessionCookie`, `clearAdminSessionCookie`, `authenticateUser`, `authenticateAdmin`, `registerUser`, `getUserProfileById`, `updateUserProfile`, `changeUserPassword`, `requestPasswordReset`, `resetUserPassword`, `requestEmailVerification`, `verifyUserEmail`, `listCustomers`, `deleteCustomer`, `countUsers`, `getUserPublicProfilesMap` |
| `src/modules/catalog` | `brands`, `categories`, `products`, `product_images`, `product_variants` | `listProducts`, `getProductByIdOrSlug`, `createProduct`, `updateProduct`, `deleteProduct`, `listCategories`, `createCategory`, `updateCategory`, `deleteCategory`, `listBrands`, `createBrand`, `updateBrand`, `deleteBrand`, `getAvailableStockForCart`, `getCatalogSnapshotsForCart`, `getProductsByIdsForWishlist`, `reserveOrderItemsStock`, `restoreOrderItemsStock`, `updateProductRating`, `getCatalogAnalytics`; Client: `ProductCard` (`client.ts`) |
| `src/modules/addresses` | `user_addresses` | `listUserAddresses`, `createUserAddress`, `updateUserAddress`, `deleteUserAddress`, `getUserAddressForCheckout`, `formatSavedAddress`; Client: `INDONESIA_PROVINCES`, `getCitiesByProvince`, `formatAddressDisplay` (`client.ts`) |
| `src/modules/vouchers` | `vouchers`, `voucher_redemptions` | `listVouchers`, `createVoucher`, `updateVoucher`, `deleteVoucher`, `validateVoucherForSubtotal`, `claimVoucherForOrder`, `releaseVoucherQuota` |
| `src/modules/cart` | `cart_items` | `listCartItems`, `addToCart`, `updateCartItem`, `removeCartItem`, `getCartCheckoutItems`, `clearUserCart` |
| `src/modules/wishlist` | `wishlist_items` | `listWishlist`, `listWishlistProductIds`, `toggleWishlistItem`, `removeWishlistItem` |
| `src/modules/orders` | `orders`, `order_items`, `order_status_history`, `order_returns` | `listOrders`, `getOrderDetailForActor`, `createOrder`, `submitPaymentProof`, `validateOrderPayment`, `updateOrderStatus`, `archiveOrder`, `expireOverdueOrders`, `autoCompleteDeliveredOrders`, `requestOrderReturn`, `submitReturnShipment`, `updateOrderReturnStatus`, `assertVerifiedPurchase`, `getOrderAnalytics` |
| `src/modules/reviews` | `product_reviews` | `listProductReviews`, `upsertVerifiedReview` |
| `src/modules/settings` | `store_settings` | `getStoreSettings`, `getStoreShippingFee`, `getStoreShippingConfig`, `getStorePaymentExpiryHours`, `getStoreOrderPolicies`, `updateStoreSettings` |
| `src/modules/notifications` | `notifications` | `createNotification`, `listNotificationsForUser`, `listNotificationsForAdmin`, `markNotificationRead`, `markAllNotificationsRead`, `sendTransactionalEmail` |
| `src/modules/whatsapp` | `whatsapp_auth_state`, `whatsapp_otps` | `connectWhatsApp`, `disconnectWhatsApp`, `getWhatsAppStatus`, `hasSavedWhatsAppSession`, `sendWhatsAppMessage`, `requestWhatsAppOtp`, `verifyWhatsAppOtp`, `cleanupExpiredWhatsAppOtps` |
| `src/modules/media` | `uploaded_files` | `uploadMedia`, `assertOwnedUploadUrl` |
| `src/modules/audit` | `admin_audit_logs` | `recordAdminAuditLog`, `listAdminAuditLogs` |
| `src/modules/rate-limit` | `rate_limits` | `checkRateLimits`, `cleanupExpiredRateLimits`, `getClientIp` |
| `src/modules/admin-analytics` | *(read-only composition)* | `getAdminDashboardStats` |

## Runtime & Next.js 16 Conventions
- **Bun-native runtime**: Always run scripts via `bun` / `bun --bun` (dev server runs on port `4000`). Use Bun-native APIs (`SQL` via `drizzle-orm/bun-sql`, `S3Client` from `"bun"`, `Bun.password`, `Bun.randomUUIDv7()`) instead of adding redundant Node packages (`pg`, `bcrypt`, `@aws-sdk/client-s3`, `uuid`).
- **Async Request APIs**: In Next.js 16 Route Handlers and dynamic pages, `context.params`, `cookies()`, and `headers()` are async and must be `await`ed.
- **`cacheComponents: true` & `<Suspense>`**: `next.config.ts` enables `cacheComponents: true` and `partialPrefetching: true`. Wrap dynamic data access in Server Components (`cookies()`, `headers()`, `searchParams`, uncached DB queries) and any Client Component using `useSearchParams()` inside `<Suspense>` so builds/prerendering do not fail.
- **Auth Enforcement & Account Recovery**: There is no `middleware.ts` / `proxy.ts`. Customer (`users`/`sessions`) and admin (`admins`/`admin_sessions`) sessions are separated; enforce auth/RBAC explicitly in every protected API route via `requireAuth()`, `requireAdmin()`, or `requireAnyActor()` (admin UI redirects client-side in `src/shared/layouts/AdminLayout.tsx`). Never return `users.password` or `admins.password` from queries; always use explicit column projections in `.select({...})` / `.returning({...})`. Use SHA-256 hashed `auth_tokens` for password reset (revoking active user sessions on reset) and email verification (resetting `emailValidated = false` when a user changes email).

## API Conventions
- Throw `new AppError(message, status)` from module services (`src/modules/*/service.ts`) instead of returning `NextResponse`. Wrap every route handler in `try/catch` with `handleApiError(err)` from `src/shared/lib/response.ts` (maps `AppError` and PostgreSQL `23505`/`23503` to `409`).
- Use `ok`, `fail`, `parsePagination`, `buildPaginationMeta`, and `okPaginated(items, meta)` from `src/shared/lib/response.ts` so paginated `data` remains a plain array (`T[]`) for backward compatibility with existing frontend consumers.
- **Zod v4**: Read validation error messages from `parsed.error.issues[0]?.message` (not deprecated `.errors`).
- Resolve product `brandName` and `categoryName` via atomic find-or-create by `slug` (`onConflictDoNothing` + re-select) inside `db.transaction`, keeping relational `brands` and `categories` tables without requiring separate master-data creation first (Brands are omitted from the landing page and admin sidebar).
- In `/api/upload`, allow non-admin authenticated users to upload only to `avatars`, `payments`, and `returns`; keep catalog/store asset folders (`products`, `categories`, `brands`, `store`) admin-only.
- **S3 Asset Lifecycle**: When replacing or deleting entities with uploaded image URLs, call `cleanupReplacedS3Urls()` or `deleteS3ByUrl()` from `src/shared/lib/s3.ts` **after** the DB mutation/transaction succeeds (never inside the transaction, to avoid deleting files on rollback).

## Database, Transactions & Financial Integrity
- `bun run db:generate` fails in this repository due to a legacy snapshot version; use `bun run db:push --force` to sync Drizzle schema changes to PostgreSQL. When `drizzle-kit` hits rename/create ambiguity (e.g. enums or indexes), pass `--hints '<json-array>'` for non-interactive resolution (or `\r` if prompted interactively).
- Drizzle ORM v1 RC uses `defineRelations(schema, (r) => ...)` (RQB v2) rather than legacy `relations(table, ...)`. Whenever adding a new table in `src/modules/<module>/schema.ts`, re-export it in `src/shared/db/schema.ts` (referenced by `drizzle.config.ts`) and register its relations in `src/shared/db/index.ts`.
- Keep `onDelete: "restrict"` on `products.brandId`, `products.categoryId`, `orders.userId`, and `orderItems.productId` to protect historical order records, and use `onDelete: "set null"` on `orderItems.variantId` and `orders.voucherId` alongside snapshotted fields (`variantName`, `variantSku`, `voucherCode`).
- Perform cross-module stock and voucher quota updates atomically inside `db.transaction` by passing `tx` to module public functions:
  - **Catalog Variants & Lifecycle**: Always upsert `product_variants` in-place by `id` or `sku` in `updateProduct` (never delete-and-reinsert all variants, which breaks `cart_items` and detaches `order_items.variantId`). Keep `products.stock` synchronized with total `product_variants.stock` across create, update, stock reservation, and restoration (with `variantSku` fallback on restore), and support per-variant `weightGrams` with fallback to `products.weightGrams`. Archive discontinued products via `products.isActive = false` (storefront queries filter `isActive = true`; only authenticated admin queries may pass `includeInactive: true`).
  - **Stock (`catalog.reserveOrderItemsStock`)**: use `gte(productVariants.stock, qty)` for variant items or `gte(products.stock, qty)` for non-variant items (requiring `products.isActive = true`), sorting by `(productId, variantId ?? 0)` ascending to avoid deadlocks. Require `variantId` when a product has variants, and key cart mutations by `cartItemId`.
  - **Vouchers (`vouchers.validateVoucherForSubtotal` / `claimVoucherForOrder` / `releaseVoucherQuota`)**: always pass `userId` so `voucher_redemptions` enforces `perUserLimit` atomically inside `src/modules/vouchers` without querying `orders`, alongside global `usageLimit` claims (`or(isNull(vouchers.usageLimit), lt(vouchers.usedCount, vouchers.usageLimit))`) and quota release (`GREATEST(used_count - 1, 0)`) on cancellation/expiry.
  - **Selective Cart Checkout**: pass optional `cartItemIds` to `getCartCheckoutItems` and `clearUserCart` inside `createOrder` so unselected cart items remain intact.
- **Order Lifecycle, Safe Archiving, Returns & Net Revenue**:
  - Payments use `cod`, `transfer`, and `qris` (no wallet): block `pending -> processing` for `transfer`/`qris` unless `paymentStatus === "paid"` (validated by admin via `PATCH /api/orders/[id]/payment`), and automatically mark `cod` orders as `paid` when transitioned to `completed`.
  - Allow customers to self-cancel their own `pending` orders only when `paymentMethod === "cod"` or `paymentStatus` is `"unpaid"`/`"rejected"`. Sweep both overdue unpaid orders (`expireOverdueOrders`) and overdue delivered orders (`autoCompleteDeliveredOrders`, using `store_settings.autoCompleteDays` and skipping orders with active `requested`/`approved` returns).
  - Never hard-delete orders: `archiveOrder` (`DELETE /api/orders/[id]`) only toggles `isArchived` on final (`completed`/`cancelled`) orders.
  - Enforce `store_settings.returnWindowDays`, partial item selection with proportional voucher discount calculation, buyer return shipment tracking (`returnCourier`/`returnTrackingNumber`), and optional atomic stock restoration (`restoreStock`) when marking a return `refunded`.
  - In `getOrderAnalytics`, exclude `cancelled` orders from both total and daily 7-day revenue queries and deduct `refunded` return amounts to report net revenue.
- Always append a row to `order_status_history` inside `db.transaction` whenever an order is created, payment proof is uploaded/validated, or its status changes.
- Enforce Verified Purchase for `product_reviews` (`orders.assertVerifiedPurchase`) and recompute `products.rating` (`catalog.updateProductRating`) inside the same transaction.

## Frontend, Styling & React 19 ESLint
- **Tailwind CSS v4 + DaisyUI v5**: Use the `tokosedia` theme defined in `app/globals.css` and prefer DaisyUI semantic tokens (`bg-base-100`, `bg-base-200`, `text-base-content`, `btn-primary`, `badge-soft`, `card-border`) over hardcoded colors.
- **Language**: Keep all user-facing UI copy, Zod validation messages, and `AppError` messages in **Bahasa Indonesia** (`lang="id"`).
- Satisfy `react-hooks/set-state-in-effect`: never call `setState` (such as `setLoading(true)`) synchronously inside `useEffect` or inside a helper invoked directly by `useEffect`; initialize loading state and update state inside async callbacks (`.then` / `.finally`).
- In `app/admin/**`, use `useToast()` (`ToastProvider`, types `"success" | "error" | "info"`) and `ConfirmModal` from `src/shared/ui/` instead of native `alert()`, `confirm()`, or `prompt()`.

## Verification
- After edits, run `bunx tsc --noEmit` and `bun run lint` on modified files. If any App Router route was deleted, remove `.next/dev/types` and `.next/types` before running `bunx tsc --noEmit` to avoid stale `TS2307` validator errors.
