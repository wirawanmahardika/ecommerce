import { and, count, desc, eq, ilike, inArray, or, SQL } from "drizzle-orm";
import { db } from "@/src/shared/db";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls } from "@/src/shared/lib/s3";
import { admins, users } from "./schema";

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
  };
}

export async function authenticateAdmin(identifier: string, password: string) {
  const [admin] = await db
    .select()
    .from(admins)
    .where(or(eq(admins.username, identifier), eq(admins.email, identifier)))
    .limit(1);

  if (!admin || !(await Bun.password.verify(password, admin.password))) {
    throw new AppError("Username/email atau password admin salah", 401);
  }

  return {
    id: admin.id,
    username: admin.username,
    fullname: admin.fullname,
    email: admin.email,
  };
}

export async function getAdminProfileById(adminId: string) {
  const [row] = await db
    .select({
      id: admins.id,
      email: admins.email,
      fullname: admins.fullname,
      username: admins.username,
    })
    .from(admins)
    .where(eq(admins.id, adminId))
    .limit(1);

  return row ?? null;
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
    })
    .returning({
      id: users.id,
      fullname: users.fullname,
      username: users.username,
      email: users.email,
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
  const [existing] = await db
    .select({ id: users.id, avatarUrl: users.avatarUrl })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!existing) {
    throw new AppError("Pengguna tidak ditemukan", 404);
  }

  const nextAvatarUrl =
    input.avatarUrl === undefined
      ? existing.avatarUrl
      : input.avatarUrl && input.avatarUrl.trim() !== ""
        ? input.avatarUrl.trim()
        : null;

  const [updated] = await db
    .update(users)
    .set({
      fullname: input.fullname.trim(),
      username: input.username.trim(),
      email: input.email.trim().toLowerCase(),
      avatarUrl: nextAvatarUrl,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      fullname: users.fullname,
      username: users.username,
      email: users.email,
      avatarUrl: users.avatarUrl,
    });

  if (!updated) {
    throw new AppError("Pengguna tidak ditemukan", 404);
  }

  await cleanupReplacedS3Urls([existing.avatarUrl], [updated.avatarUrl]);

  return updated;
}

export async function listCustomers(
  filters: { q?: string | null },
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

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult, rows] = await Promise.all([
    db.select({ total: count() }).from(users).where(whereClause),
    db
      .select({
        id: users.id,
        fullname: users.fullname,
        username: users.username,
        email: users.email,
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

export async function deleteCustomer(userId: string) {
  const [deleted] = await db
    .delete(users)
    .where(eq(users.id, userId))
    .returning({ id: users.id });

  if (!deleted) {
    throw new AppError("Customer tidak ditemukan", 404);
  }

  return deleted;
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
