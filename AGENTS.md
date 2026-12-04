# Project Rules — TokoSedia E-Commerce

## Architecture & Service Layer
- Keep `app/api/**/route.ts` handlers thin (auth check, Zod validation, service call, response formatting). Place business logic and multi-step database queries in `src/services/`.
- Use `okPaginated(items, meta)` from `src/lib/response.ts` for paginated list endpoints so `data` remains a plain array (`T[]`) for backward compatibility with existing frontend consumers.

## Database, Transactions & Financial Integrity
- `bun run db:generate` fails in this repository due to a legacy snapshot version; use `bun run db:push` to sync Drizzle schema changes to PostgreSQL.
- Keep `onDelete: "restrict"` on `products.brandId`, `products.categoryId`, `orders.userId`, and `orderItems.productId` to protect historical order records.
- Perform stock and wallet balance deductions using atomic conditional updates (`gte(products.stock, qty)`, `gte(wallets.balance, total)`) inside `db.transaction`, sorting product IDs ascending to avoid deadlocks.
- Always record a corresponding row in `wallet_transactions` (`topup`, `payment`, `refund`, `adjustment`) whenever `wallets.balance` changes.

## Frontend & React 19 ESLint
- Satisfy `react-hooks/set-state-in-effect`: never call `setState` (such as `setLoading(true)`) synchronously inside `useEffect` or inside a helper invoked directly by `useEffect`; initialize loading state and update state inside async callbacks (`.then` / `.finally`).
- In `app/admin/**`, use `useToast()` (`ToastProvider`) and `ConfirmModal` instead of native `alert()`, `confirm()`, or `prompt()`.

## Verification
- After edits, run `bunx tsc --noEmit` and `bun run lint` on modified files.
