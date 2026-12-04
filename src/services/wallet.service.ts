import { count, desc, eq, sql } from "drizzle-orm";
import { db, users, wallets, walletTransactions } from "@/src/db";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/lib/response";

export async function topupWallet(userId: string, amount: number) {
  return db.transaction(async (tx) => {
    const [wallet] = await tx
      .update(wallets)
      .set({
        balance: sql`${wallets.balance} + ${amount}`,
        updatedAt: new Date(),
      })
      .where(eq(wallets.userId, userId))
      .returning();

    if (!wallet) {
      throw new AppError("Wallet tidak ditemukan", 404);
    }

    await tx.insert(walletTransactions).values({
      walletId: wallet.id,
      userId,
      type: "topup",
      amount,
      balanceBefore: wallet.balance - amount,
      balanceAfter: wallet.balance,
      description: "Top up saldo wallet",
    });

    return wallet;
  });
}

export async function listWalletTransactions(
  userId: string,
  pagination: PaginationParams
) {
  const [countResult, items] = await Promise.all([
    db
      .select({ total: count() })
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, userId)),
    db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, userId))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(pagination.limit)
      .offset(pagination.offset),
  ]);

  const total = Number(countResult[0]?.total ?? 0);
  return {
    items,
    meta: buildPaginationMeta(total, pagination.page, pagination.limit),
  };
}

export async function updateCustomerAccount(params: {
  customerId: string;
  role?: "user" | "admin";
  balance?: number;
  adminUsername: string;
}) {
  const { customerId, role, balance, adminUsername } = params;

  await db.transaction(async (tx) => {
    if (role === "user" || role === "admin") {
      await tx
        .update(users)
        .set({ role, updatedAt: new Date() })
        .where(eq(users.id, customerId));
    }

    if (typeof balance === "number" && Number.isInteger(balance) && balance >= 0) {
      const [existingWallet] = await tx
        .select()
        .from(wallets)
        .where(eq(wallets.userId, customerId))
        .limit(1);

      if (existingWallet && existingWallet.balance !== balance) {
        await tx
          .update(wallets)
          .set({ balance, updatedAt: new Date() })
          .where(eq(wallets.id, existingWallet.id));

        await tx.insert(walletTransactions).values({
          walletId: existingWallet.id,
          userId: customerId,
          type: "adjustment",
          amount: Math.abs(balance - existingWallet.balance),
          balanceBefore: existingWallet.balance,
          balanceAfter: balance,
          description: `Penyesuaian saldo oleh admin (${adminUsername})`,
        });
      }
    }
  });
}
