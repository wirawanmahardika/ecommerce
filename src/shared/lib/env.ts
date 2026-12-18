import { z } from "zod";

/**
 * Validasi environment variable sisi server.
 *
 * - Divalidasi secara *lazy* (saat pertama kali dipakai di runtime), sehingga
 *   `next build` tidak gagal hanya karena secret belum tersedia saat build.
 * - Di production (`NODE_ENV=production`) variabel wajib TIDAK memiliki
 *   fallback: aplikasi gagal cepat (fail-fast) dengan pesan yang jelas.
 * - Di development tersedia default lokal agar `bun run dev` tetap mulus.
 */

export const isProduction = process.env.NODE_ENV === "production";

/** `true` selama `next build` (secret runtime mungkin belum tersedia). */
export const isBuildPhase =
  process.env.NEXT_PHASE === "phase-production-build";

export const DEV_DEFAULTS = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5430/shop",
  S3_ENDPOINT: "http://localhost:9000",
  S3_REGION: "us-east-1",
  S3_BUCKET: "tokosedia",
  S3_ACCESS_KEY_ID: "rustfsadmin",
  S3_SECRET_ACCESS_KEY: "rustfsadmin",
} as const;

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

const httpUrl = z
  .string()
  .trim()
  .url()
  .refine((val) => /^https?:\/\//i.test(val), "harus diawali http:// atau https://")
  .transform((val) => val.replace(/\/+$/, ""));

function requiredInProduction<T extends z.ZodTypeAny>(
  schema: T,
  devDefault?: string
) {
  return z.preprocess((val) => {
    const trimmed = typeof val === "string" ? val.trim() : val;
    if (trimmed === undefined || trimmed === "") {
      return isProduction ? undefined : devDefault;
    }
    return trimmed;
  }, schema);
}

const serverEnvSchema = z
  .object({
    DATABASE_URL: requiredInProduction(
      z.string().min(1, "wajib diisi"),
      DEV_DEFAULTS.DATABASE_URL
    ),
    S3_ENDPOINT: requiredInProduction(httpUrl, DEV_DEFAULTS.S3_ENDPOINT),
    S3_REGION: requiredInProduction(
      z.string().min(1, "wajib diisi"),
      DEV_DEFAULTS.S3_REGION
    ),
    S3_BUCKET: requiredInProduction(
      z.string().min(1, "wajib diisi"),
      DEV_DEFAULTS.S3_BUCKET
    ),
    S3_ACCESS_KEY_ID: requiredInProduction(
      z.string().min(1, "wajib diisi"),
      DEV_DEFAULTS.S3_ACCESS_KEY_ID
    ),
    S3_SECRET_ACCESS_KEY: requiredInProduction(
      z.string().min(1, "wajib diisi"),
      DEV_DEFAULTS.S3_SECRET_ACCESS_KEY
    ),
    /** Base URL publik aplikasi, dipakai untuk tautan email (reset password, verifikasi). */
    APP_URL: optionalString.pipe(httpUrl.optional()),
    RESEND_API_KEY: optionalString,
    EMAIL_FROM: optionalString,
    /** Token rahasia untuk memicu endpoint cron `/api/cron/maintenance`. */
    CRON_SECRET: optionalString.pipe(
      z.string().min(32, "minimal 32 karakter").optional()
    ),
  })
  .superRefine((env, ctx) => {
    if (!isProduction) return;

    if (!env.APP_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["APP_URL"],
        message:
          "wajib diisi di production (mencegah password reset poisoning via Host header)",
      });
    } else if (!env.APP_URL.startsWith("https://")) {
      ctx.addIssue({
        code: "custom",
        path: ["APP_URL"],
        message: "harus menggunakan https:// di production",
      });
    }

    const insecureCredentials = new Set(["rustfsadmin", "minioadmin"]);
    if (
      insecureCredentials.has(env.S3_ACCESS_KEY_ID) ||
      insecureCredentials.has(env.S3_SECRET_ACCESS_KEY)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["S3_SECRET_ACCESS_KEY"],
        message: "tidak boleh memakai kredensial default di production",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = serverEnvSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    S3_ENDPOINT: process.env.S3_ENDPOINT,
    S3_REGION: process.env.S3_REGION,
    S3_BUCKET: process.env.S3_BUCKET,
    S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY,
    // NEXT_PUBLIC_APP_URL tetap didukung untuk kompatibilitas mundur
    APP_URL: process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
    CRON_SECRET: process.env.CRON_SECRET,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Konfigurasi environment tidak valid:\n${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

/**
 * Mengembalikan base URL aplikasi untuk tautan di email.
 * Production: selalu dari `APP_URL` (tidak pernah dari header request).
 * Development: fallback ke origin request bila `APP_URL` kosong.
 */
export function getAppBaseUrl(requestOrigin?: string): string {
  const { APP_URL } = getServerEnv();
  if (APP_URL) return APP_URL;
  if (isProduction) {
    throw new Error("APP_URL wajib diisi di production");
  }
  return (requestOrigin ?? "http://localhost:4000").replace(/\/+$/, "");
}
