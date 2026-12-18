import { S3Client } from "bun";
import { getServerEnv } from "./env";
import { loadServerPackage } from "./node-require";
import { AppError } from "./response";

const globalForS3 = globalThis as unknown as {
  s3: S3Client | undefined;
};

export const UPLOAD_FOLDERS = [
  "products",
  "categories",
  "brands",
  "avatars",
  "payments",
  "returns",
  "store",
] as const;

export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

/** Folder berisi data pribadi: hanya boleh disajikan lewat /api/files (dengan cek izin). */
export const PRIVATE_UPLOAD_FOLDERS: ReadonlySet<UploadFolder> = new Set([
  "payments",
  "returns",
]);

const UPLOAD_FOLDER_SET: ReadonlySet<string> = new Set(UPLOAD_FOLDERS);

export function isUploadFolder(value: string): value is UploadFolder {
  return UPLOAD_FOLDER_SET.has(value);
}

export const IMAGE_MIME_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
} as const;

export type AllowedImageMime = keyof typeof IMAGE_MIME_EXTENSIONS;

/**
 * Format key yang dibuat aplikasi: `<folder>/<uuidv7>.<ext>`.
 * Hanya key dengan format ini yang boleh dihapus/diterima sebagai referensi upload.
 */
const MANAGED_KEY_REGEX = new RegExp(
  `^(${UPLOAD_FOLDERS.join("|")})/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(jpg|jpeg|png|webp|gif)$`
);

export function isManagedS3Key(key: string): boolean {
  return MANAGED_KEY_REGEX.test(key);
}

export function getS3Client(): S3Client {
  if (!globalForS3.s3) {
    const env = getServerEnv();
    globalForS3.s3 = new S3Client({
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    });
  }
  return globalForS3.s3;
}

export function getPublicFileUrl(key: string): string {
  const cleanKey = key.replace(/^\/+/, "");
  const folder = cleanKey.split("/")[0] as UploadFolder;
  const publicBase = process.env.S3_PUBLIC_URL?.trim();
  // File privat tidak pernah diberi URL CDN/publik agar selalu melewati cek izin.
  if (publicBase && !PRIVATE_UPLOAD_FOLDERS.has(folder)) {
    return `${publicBase.replace(/\/+$/, "")}/${cleanKey}`;
  }
  return `/api/files/${cleanKey}`;
}

/**
 * Deteksi tipe gambar dari magic bytes (bukan dari `file.type`/nama file
 * yang dikendalikan client). Mengembalikan null bila bukan gambar yang diizinkan.
 */
export function detectImageMime(bytes: Uint8Array): AllowedImageMime | null {
  const startsWith = (sig: number[], offset = 0) =>
    sig.every((b, i) => bytes[offset + i] === b);

  if (bytes.length >= 3 && startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 6 &&
    (startsWith([0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
      startsWith([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))
  ) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    startsWith([0x52, 0x49, 0x46, 0x46]) &&
    startsWith([0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  return null;
}

export function getPresignedFileUrl(key: string, expiresIn = 3600): string {
  const s3 = getS3Client();
  return s3.presign(key.replace(/^\/+/, ""), { expiresIn });
}

/**
 * Memvalidasi & me-re-encode gambar menggunakan `sharp` untuk:
 * - menghapus metadata EXIF/GPS,
 * - memperbaiki orientasi otomatis,
 * - menetralkan file polyglot / gambar rusak.
 */
async function sanitizeImageBuffer(
  bytes: Uint8Array,
  detectedMime: AllowedImageMime
): Promise<{ data: Uint8Array; mime: AllowedImageMime }> {
  try {
    const sharpMod = loadServerPackage<
      typeof import("sharp")["default"] & {
        default?: typeof import("sharp")["default"];
      }
    >("sharp");
    const sharp = sharpMod.default ?? sharpMod;
    if (detectedMime === "image/gif") {
      const sanitized = await sharp(bytes, {
        animated: true,
        limitInputPixels: 40_000_000,
      })
        .gif()
        .toBuffer();
      return { data: new Uint8Array(sanitized), mime: "image/gif" };
    }

    const sanitized = await sharp(bytes, { limitInputPixels: 40_000_000 })
      .rotate()
      .webp({ quality: 85 })
      .toBuffer();
    return { data: new Uint8Array(sanitized), mime: "image/webp" };
  } catch (err) {
    console.error("[Upload:Sanitize]", err);
    throw new AppError("Isi file gambar tidak valid atau rusak", 400);
  }
}

/**
 * Mengunggah gambar ke S3. Tipe & ekstensi ditentukan dari magic bytes,
 * lalu di-re-encode agar bebas EXIF/GPS dan polyglot.
 */
export async function uploadToS3(
  file: File,
  folder: UploadFolder
): Promise<{ key: string; url: string; mimeType: AllowedImageMime }> {
  const s3 = getS3Client();
  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectImageMime(rawBytes);
  if (!detectedMime) {
    throw new AppError(
      "Isi file bukan gambar JPG, PNG, WebP, atau GIF yang valid",
      400
    );
  }

  const { data: bytes, mime } = await sanitizeImageBuffer(rawBytes, detectedMime);
  const key = `${folder}/${Bun.randomUUIDv7()}.${IMAGE_MIME_EXTENSIONS[mime]}`;

  await s3.write(key, bytes, { type: mime });

  return {
    key,
    url: getPublicFileUrl(key),
    mimeType: mime,
  };
}

export async function deleteFromS3(key: string): Promise<void> {
  const s3 = getS3Client();
  await s3.delete(key);
}

export function extractS3KeyFromUrl(
  url: string | null | undefined
): string | null {
  if (!url) return null;

  if (url.startsWith("/api/files/")) {
    const key = url.slice("/api/files/".length).split("?")[0];
    return key || null;
  }

  const publicBase = process.env.S3_PUBLIC_URL?.trim().replace(/\/+$/, "");
  if (publicBase && url.startsWith(`${publicBase}/`)) {
    const key = url.slice(publicBase.length + 1).split("?")[0];
    return key || null;
  }

  return null;
}

export async function deleteS3ByUrl(
  url: string | null | undefined
): Promise<void> {
  const key = extractS3KeyFromUrl(url);
  // Hanya hapus object yang dibuat oleh aplikasi (format key terkelola)
  if (!key || !isManagedS3Key(key)) return;
  try {
    await deleteFromS3(key);
  } catch (err) {
    console.error(`Failed to delete S3 object "${key}":`, err);
  }
}

export async function cleanupReplacedS3Urls(
  oldUrls: Array<string | null | undefined>,
  newUrls: Array<string | null | undefined>
): Promise<void> {
  const keepSet = new Set(
    newUrls.filter((u): u is string => Boolean(u && u.trim()))
  );
  const toDelete = Array.from(
    new Set(
      oldUrls.filter(
        (u): u is string => Boolean(u && u.trim() && !keepSet.has(u))
      )
    )
  );
  await Promise.all(toDelete.map((u) => deleteS3ByUrl(u)));
}
