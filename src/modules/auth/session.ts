import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { db } from "@/src/shared/db";
import { fail } from "@/src/shared/lib/response";
import { adminSessions, admins, sessions, users } from "./schema";

export const SESSION_COOKIE_NAME = "shop_session";
export const ADMIN_SESSION_COOKIE_NAME = "admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 hari untuk customer
const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 jam untuk admin
const SESSION_TOKEN_REGEX = /^[A-Za-z0-9_-]{43}$/;

export interface SessionUser {
  id: string;
  username: string;
  role: "user" | "admin";
}

function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

function hashSessionToken(token: string): string {
  return new Bun.CryptoHasher("sha256").update(token).digest("hex");
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  if (!SESSION_TOKEN_REGEX.test(token)) return null;

  const tokenHash = hashSessionToken(token);

  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, sql`now()`)
      )
    )
    .limit(1);

  if (!row) return null;

  return {
    id: row.id,
    username: row.username,
    role: "user",
  };
}

export async function verifyAdminSessionToken(
  token: string
): Promise<SessionUser | null> {
  if (!SESSION_TOKEN_REGEX.test(token)) return null;

  const tokenHash = hashSessionToken(token);

  const [row] = await db
    .select({
      id: admins.id,
      username: admins.username,
    })
    .from(adminSessions)
    .innerJoin(admins, eq(adminSessions.adminId, admins.id))
    .where(
      and(
        eq(adminSessions.tokenHash, tokenHash),
        isNull(adminSessions.revokedAt),
        gt(adminSessions.expiresAt, sql`now()`)
      )
    )
    .limit(1);

  if (!row) return null;

  return {
    id: row.id,
    username: row.username,
    role: "admin",
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getAdminSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyAdminSessionToken(token);
}

export async function setSessionCookie(
  user: Pick<SessionUser, "id"> & Partial<SessionUser>
) {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await db.insert(sessions).values({
    id: Bun.randomUUIDv7(),
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function setAdminSessionCookie(
  admin: Pick<SessionUser, "id"> & Partial<SessionUser>
) {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000);

  await db.insert(adminSessions).values({
    id: Bun.randomUUIDv7(),
    adminId: admin.id,
    tokenHash,
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_TTL_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token && SESSION_TOKEN_REGEX.test(token)) {
    const tokenHash = hashSessionToken(token);
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt)));
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function clearAdminSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;

  if (token && SESSION_TOKEN_REGEX.test(token)) {
    const tokenHash = hashSessionToken(token);
    await db
      .update(adminSessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(adminSessions.tokenHash, tokenHash),
          isNull(adminSessions.revokedAt)
        )
      );
  }

  cookieStore.delete(ADMIN_SESSION_COOKIE_NAME);
}

/**
 * Proteksi CSRF lapis kedua (selain cookie SameSite=Lax):
 * memverifikasi header `Origin` dan `Sec-Fetch-Site` untuk menolak permintaan lintas situs.
 */
async function verifySameOriginRequest(): Promise<Response | null> {
  const headerStore = await headers();
  const secFetchSite = headerStore.get("sec-fetch-site");
  const secFetchMode = headerStore.get("sec-fetch-mode");

  if (secFetchSite === "cross-site" && secFetchMode !== "navigate") {
    return fail("Permintaan lintas situs ditolak", 403);
  }

  const originHeader = headerStore.get("origin");
  if (originHeader) {
    let originHost: string;
    try {
      originHost = new URL(originHeader).host.toLowerCase();
    } catch {
      return fail("Origin permintaan tidak valid", 403);
    }

    const allowedHosts = new Set<string>();
    const reqHost = (
      headerStore.get("x-forwarded-host") ||
      headerStore.get("host") ||
      ""
    )
      .split(",")[0]
      ?.trim()
      .toLowerCase();
    if (reqHost) allowedHosts.add(reqHost);

    const configuredAppUrl =
      process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
    if (configuredAppUrl) {
      try {
        allowedHosts.add(new URL(configuredAppUrl).host.toLowerCase());
      } catch {
        // Abaikan jika format belum valid
      }
    }

    if (allowedHosts.size > 0 && !allowedHosts.has(originHost)) {
      return fail("Permintaan lintas situs ditolak", 403);
    }
  }

  return null;
}

export async function requireAuth(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: Response }
> {
  const originError = await verifySameOriginRequest();
  if (originError) return { error: originError };

  const user = await getSessionUser();
  if (!user) {
    return {
      error: fail("Sesi login tidak ditemukan atau telah berakhir", 401),
    };
  }
  return { user };
}

export async function requireAdmin(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: Response }
> {
  const originError = await verifySameOriginRequest();
  if (originError) return { error: originError };

  const admin = await getAdminSessionUser();
  if (!admin) {
    return {
      error: fail("Akses ditolak: hanya untuk admin", 401),
    };
  }
  return { user: admin };
}

export async function requireAnyActor(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: Response }
> {
  const originError = await verifySameOriginRequest();
  if (originError) return { error: originError };

  const admin = await getAdminSessionUser();
  if (admin) return { user: admin };

  const customer = await getSessionUser();
  if (customer) return { user: customer };

  return {
    error: fail("Sesi login tidak ditemukan atau telah berakhir", 401),
  };
}
