# Project Rules — TokoSedia E-Commerce

## Architecture & Service Layer
- Keep `app/api/**/route.ts` handlers thin (auth check, Zod validation, service call, response formatting). Place business logic and multi-step database queries in `src/services/`.
- Use `okPaginated(items, meta)` from `src/lib/response.ts` for paginated list endpoints so `data` remains a plain array (`T[]`) for backward compatibility with existing frontend consumers.

## Database, Transactions & Financial Integrity
- `bun run db:generate` fails in this repository due to a legacy snapshot version; use `bun run db:push` to sync Drizzle schema changes to PostgreSQL. If `drizzle-kit` prompts interactively on an index rename/creation, send a carriage return (`\r`) rather than `\n`.
- Keep `onDelete: "restrict"` on `products.brandId`, `products.categoryId`, `orders.userId`, and `orderItems.productId` to protect historical order records, and use `onDelete: "set null"` on `orderItems.variantId` and `orders.voucherId` alongside snapshotted fields (`variantName`, `variantSku`, `voucherCode`).
- Perform stock, voucher quota, and wallet balance updates atomically inside `db.transaction`:
  - Stock: use `gte(productVariants.stock, qty)` for variant items or `gte(products.stock, qty)` for non-variant items, sorting by `(productId, variantId ?? 0)` ascending to avoid deadlocks. Require `variantId` when a product has variants, and key cart mutations by `cartItemId`.
  - Vouchers: claim quota atomically (`or(isNull(vouchers.usageLimit), lt(vouchers.usedCount, vouchers.usageLimit))`) and release quota (`GREATEST(used_count - 1, 0)`) on order cancellation.
  - Wallet: use `gte(wallets.balance, total)`.
- Always record a corresponding row in `wallet_transactions` (`topup`, `payment`, `refund`, `adjustment`) whenever `wallets.balance` changes.
- Always append a row to `order_status_history` inside `db.transaction` whenever an order is created or its status changes.
- Enforce Verified Purchase for `product_reviews` (order must belong to the user, have status `completed`, and contain the product) and recompute `products.rating` inside the same transaction.

## Frontend & React 19 ESLint
- Satisfy `react-hooks/set-state-in-effect`: never call `setState` (such as `setLoading(true)`) synchronously inside `useEffect` or inside a helper invoked directly by `useEffect`; initialize loading state and update state inside async callbacks (`.then` / `.finally`).
- In `app/admin/**`, use `useToast()` (`ToastProvider`) and `ConfirmModal` instead of native `alert()`, `confirm()`, or `prompt()`.

## Verification
- After edits, run `bunx tsc --noEmit` and `bun run lint` on modified files.
