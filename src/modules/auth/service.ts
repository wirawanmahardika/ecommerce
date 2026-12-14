import { and, count, desc, eq, ilike, inArray, ne, or, SQL } from "drizzle-orm";
import { db } from "@/src/shared/db";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/shared/lib/response";
import { users } from "./schema";

export type UserRole = (typeof users.$inferSelect)["role"];

export async function authenticateUser(identifier: string, password: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(or(eq(users.username, identifier), eq(users.email, identifier)))
    .limit(1);

  if (!user || !(await Bun.password.verify(password, user.password))) {
    throw new AppError("Username/email atau password salah", 401);
  }

  return {
    id: user.id,
    username: user.username,
    fullname: user.fullname,
    email: user.email,
    role: user.role,
  };
}

export async function registerUser(input: {
  fullname: string;
  username: string;
  email: string;
  password: string;
}) {
  const hashPassword = await Bun.password.hash(input.password);

  const [createdUser] = await db
    .insert(users)
    .values({
      fullname: input.fullname,
      username: input.username,
      email: input.email,
      password: hashPassword,
      role: "user",
    })
    .returning({
      id: users.id,
      fullname: users.fullname,
      username: users.username,
      email: users.email,
      role: users.role,
    });

  return createdUser;
}

export async function getUserProfileById(userId: string) {
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      fullname: users.fullname,
      username: users.username,
      role: users.role,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return row ?? null;
}

export async function updateUserProfile(
  userId: string,
  input: {
    fullname: string;
    username: string;
    email: string;
    avatarUrl?: string | null;
  }
) {
  const [updated] = await db
    .update(users)
    .set({
      fullname: input.fullname,
      username: input.username,
      email: input.email,
      avatarUrl: input.avatarUrl ?? null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      fullname: users.fullname,
      username: users.username,
      email: users.email,
      role: users.role,
      avatarUrl: users.avatarUrl,
    });

  if (!updated) {
    throw new AppError("Pengguna tidak ditemukan", 404);
  }

  return updated;
}

export async function listCustomers(
  filters: { q?: string | null; role?: string | null },
  pagination: PaginationParams
) {
  const conditions: SQL[] = [];
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(users.fullname, pattern),
        ilike(users.username, pattern),
        ilike(users.email, pattern)
      )!
    );
  }
  if (filters.role === "user" || filters.role === "admin") {
    conditions.push(eq(users.role, filters.role));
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
      })
      .from(users)
      .where(whereClause)
      .orderBy(desc(users.createdAt))
      .limit(pagination.limit)
      .offset(pagination.offset),
  ]);

  const total = Number(countResult[0]?.total ?? 0);
  return {
    items: rows,
    meta: buildPaginationMeta(total, pagination.page, pagination.limit),
  };
}

export async function updateCustomerRole(
  userId: string,
  role: UserRole,
  actorId?: string
) {
  if (actorId && userId === actorId && role !== "admin") {
    throw new AppError("Tidak dapat menurunkan role akun Anda sendiri", 400);
  }

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!target) {
      throw new AppError("Customer tidak ditemukan", 404);
    }

    if (target.role === "admin" && role !== "admin") {
      const [otherAdmins] = await tx
        .select({ total: count() })
        .from(users)
        .where(and(eq(users.role, "admin"), ne(users.id, userId)));

      if (Number(otherAdmins?.total ?? 0) === 0) {
        throw new AppError(
          "Tidak dapat menurunkan satu-satunya admin yang tersisa",
          400
        );
      }
    }

    const [updated] = await tx
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning({ id: users.id, role: users.role });

    return updated;
  });
}

export async function deleteCustomer(userId: string, actorId?: string) {
  if (actorId && userId === actorId) {
    throw new AppError("Tidak dapat menghapus akun Anda sendiri", 400);
  }

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!target) {
      throw new AppError("Customer tidak ditemukan", 404);
    }

    if (target.role === "admin") {
      const [otherAdmins] = await tx
        .select({ total: count() })
        .from(users)
        .where(and(eq(users.role, "admin"), ne(users.id, userId)));

      if (Number(otherAdmins?.total ?? 0) === 0) {
        throw new AppError(
          "Tidak dapat menghapus satu-satunya admin yang tersisa",
          400
        );
      }
    }

    const [deleted] = await tx
      .delete(users)
      .where(eq(users.id, userId))
      .returning({ id: users.id });

    return deleted;
  });
}

export async function countUsers(): Promise<number> {
  const [row] = await db.select({ total: count() }).from(users);
  return Number(row?.total ?? 0);
}

export async function getUserPublicProfilesMap(userIds: string[]) {
  const uniqueIds = Array.from(new Set(userIds));
  if (uniqueIds.length === 0) {
    return new Map<string, { fullname: string; username: string }>();
  }

  const rows = await db
    .select({
      id: users.id,
      fullname: users.fullname,
      username: users.username,
    })
    .from(users)
    .where(inArray(users.id, uniqueIds));

  return new Map(
    rows.map((r) => [r.id, { fullname: r.fullname, username: r.username }])
  );
}
