import { and, eq, gt, isNull } from "drizzle-orm";
import { sendTransactionalEmail } from "@/src/modules/notifications";
import { db } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import { generateSecureToken, hashToken } from "../auth.domain";
import { authTokens, sessions, users } from "../schema";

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
