import { S3Client } from "bun";

const globalForS3 = globalThis as unknown as {
  s3: S3Client | undefined;
};

export function getS3Client(): S3Client {
  if (!globalForS3.s3) {
    globalForS3.s3 = new S3Client({
      endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
      region: process.env.S3_REGION ?? "us-east-1",
      bucket: process.env.S3_BUCKET ?? "tokosedia",
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "rustfsadmin",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "rustfsadmin",
    });
  }
  return globalForS3.s3;
}

export function getPublicFileUrl(key: string): string {
  const cleanKey = key.replace(/^\/+/, "");
  const publicBase = process.env.S3_PUBLIC_URL?.trim();
  if (publicBase) {
    return `${publicBase.replace(/\/+$/, "")}/${cleanKey}`;
  }
  return `/api/files/${cleanKey}`;
}

export function getPresignedFileUrl(key: string, expiresIn = 3600): string {
  const s3 = getS3Client();
  return s3.presign(key.replace(/^\/+/, ""), { expiresIn });
}

export async function uploadToS3(
  file: File,
  folder:
    | "products"
    | "categories"
    | "brands"
    | "avatars"
    | "payments"
    | "returns"
    | "store"
): Promise<{ key: string; url: string }> {
  const s3 = getS3Client();
  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const key = `${folder}/${Bun.randomUUIDv7()}.${ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());

  await s3.write(key, bytes, {
    type: file.type || "application/octet-stream",
  });

  return {
    key,
    url: getPublicFileUrl(key),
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
  if (!key) return;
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
