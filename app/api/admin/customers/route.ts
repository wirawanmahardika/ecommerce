import { NextRequest } from "next/server";
import { and, count, desc, eq, ilike, or, SQL } from "drizzle-orm";
import { db, users, wallets } from "@/src/db";
import { requireAdmin } from "@/src/lib/auth";
import {
  handleApiError,
  okPaginated,
  parsePagination,
} from "@/src/lib/response";

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const sp = req.nextUrl.searchParams;
    const pagination = parsePagination(sp, 20, 100);
    const q = sp.get("q")?.trim();
    const role = sp.get("role");

    const conditions: SQL[] = [];
    if (q) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          ilike(users.fullname, pattern),
          ilike(users.username, pattern),
          ilike(users.email, pattern)
        )!
      );
    }
    if (role === "user" || role === "admin") {
      conditions.push(eq(users.role, role));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [countResult, rows] = await Promise.all([
      db.select({ total: count() }).from(users).where(whereClause),
      db
        .select({
          id: users.id,
          fullname: users.fullname,
          username: users.username,
          email: users.email,
          role: users.role,
          avatarUrl: users.avatarUrl,
          createdAt: users.createdAt,
          balance: wallets.balance,
        })
        .from(users)
        .leftJoin(wallets, eq(users.id, wallets.userId))
        .where(whereClause)
        .orderBy(desc(users.createdAt))
        .limit(pagination.limit)
        .offset(pagination.offset),
    ]);

    const total = Number(countResult[0]?.total ?? 0);
    return okPaginated(rows, {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
      hasNextPage: pagination.page < Math.max(1, Math.ceil(total / pagination.limit)),
      hasPrevPage: pagination.page > 1,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
