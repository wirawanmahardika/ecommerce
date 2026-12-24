import { and, eq, isNull, lt, or } from "drizzle-orm";
import { db } from "@/src/shared/db";
import {
  isValidWhatsAppPhone,
  normalizeWhatsAppPhone,
} from "@/src/shared/lib/phone";
import { AppError } from "@/src/shared/lib/response";
import { verifyPasswordConstantTime } from "../auth.domain";
import { adminSessions, admins, authTokens, sessions, users } from "../schema";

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
    throw new AppError(
      "Password baru harus berbeda dari password saat ini",
      400
    );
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
