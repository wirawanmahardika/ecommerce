import {
  and,
  count,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNull,
  lt,
  ne,
  or,
  SQL,
} from "drizzle-orm";
import { assertOwnedUploadUrl } from "@/src/modules/media";
import { sendTransactionalEmail } from "@/src/modules/notifications";
import { db, type DbExecutor } from "@/src/shared/db";
import {
  isValidWhatsAppPhone,
  normalizeWhatsAppPhone,
} from "@/src/shared/lib/phone";
import {
  AppError,
  buildPaginationMeta,
  PaginationParams,
} from "@/src/shared/lib/response";
import { cleanupReplacedS3Urls } from "@/src/shared/lib/s3";
import {
  adminSessions,
  admins,
  authTokens,
  sessions,
  users,
} from "./schema";

function generateSecureToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

function hashToken(token: string): string {
  return new Bun.CryptoHasher("sha256").update(token).digest("hex");
}

/**
 * Hash dummy untuk menyamakan waktu respons login saat akun tidak ditemukan,
 * sehingga penyerang tidak bisa menebak username/email terdaftar via timing.
 */
let dummyPasswordHashPromise: Promise<string> | undefined;
function getDummyPasswordHash(): Promise<string> {
  dummyPasswordHashPromise ??= Bun.password.hash(generateSecureToken());
  return dummyPasswordHashPromise;
}

async function verifyPasswordConstantTime(
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash) {
    await Bun.password.verify(password, await getDummyPasswordHash());
    return false;
  }
  return Bun.password.verify(password, storedHash);
}

export async function authenticateUser(identifier: string, password: string) {
  const trimmed = identifier.trim();
  const normalizedWa = normalizeWhatsAppPhone(trimmed);
  const looksLikePhone =
    /^[+\d\s\-()]+$/.test(trimmed) && isValidWhatsAppPhone(normalizedWa);

  const [user] = await db
    .select()
    .from(users)
    .where(
      looksLikePhone
        ? or(
            eq(users.username, trimmed),
            eq(users.email, trimmed.toLowerCase()),
            eq(users.whatsappNumber, normalizedWa)
          )
        : or(
            eq(users.username, trimmed),
            eq(users.email, trimmed.toLowerCase())
          )
    )
    .limit(1);

  if (!(await verifyPasswordConstantTime(password, user?.password)) || !user) {
    throw new AppError("Username/email/WhatsApp atau password salah", 401);
  }

  return {
    id: user.id,
    username: user.username,
    fullname: user.fullname,
    email: user.email,
    whatsappNumber: user.whatsappNumber,
    whatsappVerified: user.whatsappVerified,
  };
}

export async function authenticateAdmin(identifier: string, password: string) {
  const [admin] = await db
    .select()
    .from(admins)
    .where(
      or(
        eq(admins.username, identifier),
        eq(admins.email, identifier.toLowerCase())
      )
    )
    .limit(1);

  if (
    !(await verifyPasswordConstantTime(password, admin?.password)) ||
    !admin
  ) {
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
  whatsappNumber: string;
  password: string;
}) {
  const normalizedWa = normalizeWhatsAppPhone(input.whatsappNumber);
  const [waConflict] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.whatsappNumber, normalizedWa),
        eq(users.whatsappVerified, true)
      )
    )
    .limit(1);

  if (waConflict) {
    throw new AppError(
      "Nomor WhatsApp ini sudah terverifikasi pada akun lain",
      409
    );
  }

  const hashPassword = await Bun.password.hash(input.password);

  const [createdUser] = await db
    .insert(users)
    .values({
      fullname: input.fullname,
      username: input.username,
      email: input.email.trim().toLowerCase(),
      whatsappNumber: normalizedWa,
      whatsappVerified: false,
      password: hashPassword,
    })
    .returning({
      id: users.id,
      fullname: users.fullname,
      username: users.username,
      email: users.email,
      emailValidated: users.emailValidated,
      whatsappNumber: users.whatsappNumber,
      whatsappVerified: users.whatsappVerified,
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

export async function changeUserPassword(
  userId: string,
  input: { currentPassword: string; newPassword: string }
) {
  const [user] = await db
    .select({ id: users.id, password: users.password })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new AppError("Pengguna tidak ditemukan", 404);
  }

  const valid = await Bun.password.verify(input.currentPassword, user.password);
  if (!valid) {
    throw new AppError("Password saat ini tidak sesuai", 400);
  }

  if (input.currentPassword === input.newPassword) {
    throw new AppError("Password baru harus berbeda dari password saat ini", 400);
  }

  const nextHash = await Bun.password.hash(input.newPassword);
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ password: nextHash, updatedAt: now })
      .where(eq(users.id, userId));

    // Cabut semua session aktif (termasuk yang mungkin dicuri);
    // route handler menerbitkan session baru untuk perangkat saat ini.
    await tx
      .update(sessions)
      .set({ revokedAt: now })
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  });

  return { changed: true };
}

export async function requestPasswordReset(email: string, originUrl: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      fullname: users.fullname,
    })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (!user) {
    // Respons identik dengan email terdaftar untuk mencegah user enumeration
    return {
      requested: true,
      devActionUrl: null as string | null,
    };
  }

  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 jam

  await db.transaction(async (tx) => {
    await tx
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(authTokens.userId, user.id),
          eq(authTokens.purpose, "password_reset"),
          isNull(authTokens.usedAt)
        )
      );

    await tx.insert(authTokens).values({
      id: Bun.randomUUIDv7(),
      userId: user.id,
      purpose: "password_reset",
      tokenHash,
      expiresAt,
    });
  });

  const cleanOrigin = originUrl.replace(/\/+$/, "");
  const resetUrl = `${cleanOrigin}/reset-password?token=${encodeURIComponent(rawToken)}`;

  const delivery = await sendTransactionalEmail({
    to: user.email,
    subject: "Reset Password Akun TokoSedia",
    text: `Halo ${user.fullname},\n\nKami menerima permintaan untuk mengatur ulang password akun Anda. Klik tautan berikut (berlaku 1 jam):\n${resetUrl}\n\nJika Anda tidak merasa mengajukan permintaan ini, abaikan email ini.`,
  });

  return {
    requested: true,
    devActionUrl:
      delivery.provider === "console" && process.env.NODE_ENV !== "production"
        ? resetUrl
        : null,
  };
}

export async function resetUserPassword(token: string, newPassword: string) {
  const tokenHash = hashToken(token.trim());
  const now = new Date();

  const [tokenRow] = await db
    .select({
      id: authTokens.id,
      userId: authTokens.userId,
    })
    .from(authTokens)
    .where(
      and(
        eq(authTokens.tokenHash, tokenHash),
        eq(authTokens.purpose, "password_reset"),
        isNull(authTokens.usedAt),
        gt(authTokens.expiresAt, now)
      )
    )
    .limit(1);

  if (!tokenRow) {
    throw new AppError(
      "Tautan reset password tidak valid atau sudah kedaluwarsa",
      400
    );
  }

  const nextHash = await Bun.password.hash(newPassword);

  await db.transaction(async (tx) => {
    const [consumed] = await tx
      .update(authTokens)
      .set({ usedAt: now })
      .where(and(eq(authTokens.id, tokenRow.id), isNull(authTokens.usedAt)))
      .returning({ id: authTokens.id });

    if (!consumed) {
      throw new AppError("Tautan reset password sudah digunakan", 400);
    }

    await tx
      .update(users)
      .set({ password: nextHash, updatedAt: now })
      .where(eq(users.id, tokenRow.userId));

    // Revoke existing sessions so user signs in fresh with the new password
    await tx
      .update(sessions)
      .set({ revokedAt: now })
      .where(
        and(eq(sessions.userId, tokenRow.userId), isNull(sessions.revokedAt))
      );
  });

  return { reset: true };
}

export async function requestEmailVerification(
  userId: string,
  originUrl: string
) {
  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      fullname: users.fullname,
      emailValidated: users.emailValidated,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new AppError("Pengguna tidak ditemukan", 404);
  }

  if (user.emailValidated) {
    throw new AppError("Alamat email Anda sudah terverifikasi", 400);
  }

  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 jam

  await db.transaction(async (tx) => {
    await tx
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(authTokens.userId, user.id),
          eq(authTokens.purpose, "email_verification"),
          isNull(authTokens.usedAt)
        )
      );

    await tx.insert(authTokens).values({
      id: Bun.randomUUIDv7(),
      userId: user.id,
      purpose: "email_verification",
      tokenHash,
      expiresAt,
    });
  });

  const cleanOrigin = originUrl.replace(/\/+$/, "");
  const verifyUrl = `${cleanOrigin}/verify-email?token=${encodeURIComponent(rawToken)}`;

  const delivery = await sendTransactionalEmail({
    to: user.email,
    subject: "Verifikasi Alamat Email Akun TokoSedia",
    text: `Halo ${user.fullname},\n\nSilakan verifikasi alamat email Anda dengan membuka tautan berikut (berlaku 24 jam):\n${verifyUrl}`,
  });

  return {
    sent: true,
    emailDelivered: delivery.delivered,
    devActionUrl:
      delivery.provider === "console" && process.env.NODE_ENV !== "production"
        ? verifyUrl
        : null,
  };
}

export async function verifyUserEmail(token: string) {
  const tokenHash = hashToken(token.trim());
  const now = new Date();

  const [tokenRow] = await db
    .select({
      id: authTokens.id,
      userId: authTokens.userId,
    })
    .from(authTokens)
    .where(
      and(
        eq(authTokens.tokenHash, tokenHash),
        eq(authTokens.purpose, "email_verification"),
        isNull(authTokens.usedAt),
        gt(authTokens.expiresAt, now)
      )
    )
    .limit(1);

  if (!tokenRow) {
    throw new AppError(
      "Tautan verifikasi email tidak valid atau sudah kedaluwarsa",
      400
    );
  }

  await db.transaction(async (tx) => {
    const [consumed] = await tx
      .update(authTokens)
      .set({ usedAt: now })
      .where(and(eq(authTokens.id, tokenRow.id), isNull(authTokens.usedAt)))
      .returning({ id: authTokens.id });

    if (!consumed) {
      throw new AppError("Tautan verifikasi email sudah digunakan", 400);
    }

    await tx
      .update(users)
      .set({ emailValidated: true, updatedAt: now })
      .where(eq(users.id, tokenRow.userId));
  });

  return { verified: true };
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

/**
 * Menghapus session dan auth token yang sudah kedaluwarsa atau dicabut > 24 jam lalu.
 */
export async function cleanupExpiredSessionsAndTokens() {
  const now = new Date();
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [deletedUserSessions, deletedAdminSessions, deletedTokens] =
    await Promise.all([
      db
        .delete(sessions)
        .where(or(lt(sessions.expiresAt, now), lt(sessions.revokedAt, cutoff)))
        .returning({ id: sessions.id }),
      db
        .delete(adminSessions)
        .where(
          or(
            lt(adminSessions.expiresAt, now),
            lt(adminSessions.revokedAt, cutoff)
          )
        )
        .returning({ id: adminSessions.id }),
      db
        .delete(authTokens)
        .where(or(lt(authTokens.expiresAt, now), lt(authTokens.usedAt, cutoff)))
        .returning({ id: authTokens.id }),
    ]);

  return {
    userSessionsDeleted: deletedUserSessions.length,
    adminSessionsDeleted: deletedAdminSessions.length,
    authTokensDeleted: deletedTokens.length,
  };
}
