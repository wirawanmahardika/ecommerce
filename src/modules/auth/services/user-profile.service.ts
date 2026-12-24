import {
  and,
  count,
  desc,
  eq,
  ilike,
  inArray,
  ne,
  or,
  type SQL,
} from "drizzle-orm";
import { assertOwnedUploadUrl } from "@/src/modules/media";
import { db, type DbExecutor } from "@/src/shared/db";
import { normalizeWhatsAppPhone } from "@/src/shared/lib/phone";
import {
  AppError,
  buildPaginationMeta,
  type PaginationParams,
} from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls } from "@/src/shared/lib/s3";
import { users } from "../schema";

export async function getUserProfileById(userId: string) {
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      fullname: users.fullname,
      username: users.username,
      avatarUrl: users.avatarUrl,
      emailValidated: users.emailValidated,
      whatsappNumber: users.whatsappNumber,
      whatsappVerified: users.whatsappVerified,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return row ?? null;
}

export async function assertWhatsAppNumberAvailable(
  userId: string,
  whatsappNumber: string,
  executor: DbExecutor = db
) {
  const [conflict] = await executor
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.whatsappNumber, whatsappNumber),
        eq(users.whatsappVerified, true),
        ne(users.id, userId)
      )
    )
    .limit(1);

  if (conflict) {
    throw new AppError(
      "Nomor WhatsApp ini sudah terverifikasi pada akun lain",
      409
    );
  }
}

export async function markUserWhatsAppVerified(
  userId: string,
  whatsappNumber: string,
  executor: DbExecutor = db
) {
  await assertWhatsAppNumberAvailable(userId, whatsappNumber, executor);

  const [updated] = await executor
    .update(users)
    .set({
      whatsappNumber,
      whatsappVerified: true,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      whatsappNumber: users.whatsappNumber,
      whatsappVerified: users.whatsappVerified,
    });

  if (!updated) {
    throw new AppError("Pengguna tidak ditemukan", 404);
  }

  return updated;
}

export async function assertUserWhatsAppVerified(
  userId: string,
  executor: DbExecutor = db
) {
  const [user] = await executor
    .select({
      id: users.id,
      whatsappNumber: users.whatsappNumber,
      whatsappVerified: users.whatsappVerified,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new AppError("Pengguna tidak ditemukan", 404);
  }

  if (!user.whatsappNumber || !user.whatsappVerified) {
    throw new AppError(
      "Verifikasi nomor WhatsApp terlebih dahulu sebelum melakukan transaksi.",
      403
    );
  }
}

export async function updateUserProfile(
  userId: string,
  input: {
    fullname: string;
    username: string;
    email: string;
    whatsappNumber: string;
    avatarUrl?: string | null;
  }
) {
  const [existing] = await db
    .select({
      id: users.id,
      email: users.email,
      avatarUrl: users.avatarUrl,
      emailValidated: users.emailValidated,
      whatsappNumber: users.whatsappNumber,
      whatsappVerified: users.whatsappVerified,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!existing) {
    throw new AppError("Pengguna tidak ditemukan", 404);
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const emailChanged = normalizedEmail !== existing.email.trim().toLowerCase();

  const normalizedWa = normalizeWhatsAppPhone(input.whatsappNumber);
  const waChanged = normalizedWa !== (existing.whatsappNumber ?? "");
  if (waChanged) {
    await assertWhatsAppNumberAvailable(userId, normalizedWa);
  }

  const requestedAvatarUrl =
    input.avatarUrl === undefined
      ? existing.avatarUrl
      : input.avatarUrl && input.avatarUrl.trim() !== ""
        ? input.avatarUrl.trim()
        : null;

  // Avatar baru wajib berupa file hasil unggahan user ini sendiri (folder avatars)
  const nextAvatarUrl =
    requestedAvatarUrl && requestedAvatarUrl !== existing.avatarUrl
      ? await assertOwnedUploadUrl(db, {
          url: requestedAvatarUrl,
          folder: "avatars",
          owner: { type: "user", id: userId },
        })
      : requestedAvatarUrl;

  const [updated] = await db
    .update(users)
    .set({
      fullname: input.fullname.trim(),
      username: input.username.trim(),
      email: normalizedEmail,
      whatsappNumber: normalizedWa,
      avatarUrl: nextAvatarUrl,
      emailValidated: emailChanged ? false : existing.emailValidated,
      whatsappVerified: waChanged ? false : existing.whatsappVerified,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      fullname: users.fullname,
      username: users.username,
      email: users.email,
      avatarUrl: users.avatarUrl,
      emailValidated: users.emailValidated,
      whatsappNumber: users.whatsappNumber,
      whatsappVerified: users.whatsappVerified,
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
        ilike(users.email, pattern),
        ilike(users.whatsappNumber, pattern)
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
        emailValidated: users.emailValidated,
        whatsappNumber: users.whatsappNumber,
        whatsappVerified: users.whatsappVerified,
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
