import { lt, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/src/shared/db";
import { rateLimits } from "./schema";

export interface RateLimitRule {
  /** Nama aturan (contoh: "login:ip", "forgot:email") */
  scope: string;
  /** Identitas yang dibatasi (IP, userId, email, atau gabungannya) */
  identifier: string;
  /** Maksimum request dalam satu jendela waktu */
  limit: number;
  /** Durasi jendela waktu dalam detik */
  windowSeconds: number;
}

function hashKey(scope: string, identifier: string): string {
  const normalized = `${scope}:${identifier.trim().toLowerCase()}`;
  const digest = new Bun.CryptoHasher("sha256").update(normalized).digest("hex");
  return `${scope}:${digest}`;
}

/**
 * Mengambil IP client dari header reverse proxy.
 * Catatan: pastikan reverse proxy menimpa/membersihkan `x-forwarded-for`
 * agar client tidak bisa memalsukan IP.
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

/**
 * Mengecek dan menaikkan counter rate limit secara atomik di PostgreSQL.
 * Mengembalikan `null` bila diizinkan, atau `NextResponse` HTTP 429 bila melebihi batas.
 */
export async function checkRateLimits(
  rules: RateLimitRule[]
): Promise<NextResponse | null> {
  let maxRetryAfter = 0;

  for (const rule of rules) {
    const key = hashKey(rule.scope, rule.identifier);
    const windowMs = rule.windowSeconds * 1000;
    const nextResetAt = new Date(Date.now() + windowMs);

    const [row] = await db
      .insert(rateLimits)
      .values({
        key,
        count: 1,
        resetAt: nextResetAt,
      })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`CASE WHEN ${rateLimits.resetAt} <= now() THEN 1 ELSE ${rateLimits.count} + 1 END`,
          resetAt: sql`CASE WHEN ${rateLimits.resetAt} <= now() THEN ${nextResetAt} ELSE ${rateLimits.resetAt} END`,
        },
      })
      .returning({
        count: rateLimits.count,
        resetAt: rateLimits.resetAt,
      });

    if (row && row.count > rule.limit) {
      const retryAfter = Math.max(
        1,
        Math.ceil((row.resetAt.getTime() - Date.now()) / 1000)
      );
      if (retryAfter > maxRetryAfter) {
        maxRetryAfter = retryAfter;
      }
    }
  }

  if (maxRetryAfter > 0) {
    return NextResponse.json(
      {
        success: false,
        message: `Terlalu banyak permintaan. Silakan coba lagi dalam ${maxRetryAfter} detik.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(maxRetryAfter),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  return null;
}

/** Menghapus baris rate limit yang jendelanya sudah berakhir. */
export async function cleanupExpiredRateLimits(): Promise<number> {
  const deleted = await db
    .delete(rateLimits)
    .where(lt(rateLimits.resetAt, new Date()))
    .returning({ key: rateLimits.key });
  return deleted.length;
}
