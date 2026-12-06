# Project Rules — TokoSedia E-Commerce

## Architecture & Service Layer
- Keep `app/api/**/route.ts` handlers thin (auth check, Zod validation, service call, response formatting). Place business logic and multi-step database queries in `src/services/`.
- Use `okPaginated(items, meta)` from `src/lib/response.ts` for paginated list endpoints so `data` remains a plain array (`T[]`) for backward compatibility with existing frontend consumers.
- Resolve product `brandName` and `categoryName` via atomic find-or-create by `slug` (`onConflictDoNothing` + re-select) inside `db.transaction`, keeping relational `brands` and `categories` tables without requiring separate master-data creation first (Brands are omitted from the landing page and admin sidebar).
- In `/api/upload`, allow non-admin authenticated users to upload only to `avatars` and `payments`; keep catalog asset folders (`products`, `categories`, `brands`) admin-only.

## Database, Transactions & Financial Integrity
- `bun run db:generate` fails in this repository due to a legacy snapshot version; use `bun run db:push --force` to sync Drizzle schema changes to PostgreSQL. When `drizzle-kit` hits rename/create ambiguity (e.g. enums or indexes), pass `--hints '<json-array>'` for non-interactive resolution (or `\r` if prompted interactively).
- Keep `onDelete: "restrict"` on `products.brandId`, `products.categoryId`, `orders.userId`, and `orderItems.productId` to protect historical order records, and use `onDelete: "set null"` on `orderItems.variantId` and `orders.voucherId` alongside snapshotted fields (`variantName`, `variantSku`, `voucherCode`).
- Perform stock and voucher quota updates atomically inside `db.transaction`:
  - Stock: use `gte(productVariants.stock, qty)` for variant items or `gte(products.stock, qty)` for non-variant items, sorting by `(productId, variantId ?? 0)` ascending to avoid deadlocks. Require `variantId` when a product has variants, and key cart mutations by `cartItemId`.
  - Vouchers: claim quota atomically (`or(isNull(vouchers.usageLimit), lt(vouchers.usedCount, vouchers.usageLimit))`) and release quota (`GREATEST(used_count - 1, 0)`) on order cancellation.
- Payments use `cod`, `transfer`, and `qris` (no wallet): block `pending -> processing` for `transfer`/`qris` unless `paymentStatus === "paid"` (validated by admin via `PATCH /api/orders/[id]/payment`), and automatically mark `cod` orders as `paid` when transitioned to `completed`.
- Always append a row to `order_status_history` inside `db.transaction` whenever an order is created, payment proof is uploaded/validated, or its status changes.
- Enforce Verified Purchase for `product_reviews` (order must belong to the user, have status `completed`, and contain the product) and recompute `products.rating` inside the same transaction.

## Frontend & React 19 ESLint
- Satisfy `react-hooks/set-state-in-effect`: never call `setState` (such as `setLoading(true)`) synchronously inside `useEffect` or inside a helper invoked directly by `useEffect`; initialize loading state and update state inside async callbacks (`.then` / `.finally`).
- In `app/admin/**`, use `useToast()` (`ToastProvider`, types `"success" | "error" | "info"`) and `ConfirmModal` instead of native `alert()`, `confirm()`, or `prompt()`.

## Verification
- After edits, run `bunx tsc --noEmit` and `bun run lint` on modified files. If any App Router route was deleted, remove `.next/dev/types` and `.next/types` before running `bunx tsc --noEmit` to avoid stale `TS2307` validator errors.
