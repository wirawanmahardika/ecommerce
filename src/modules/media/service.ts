import { and, eq } from "drizzle-orm";
import { db, type DbExecutor } from "@/src/shared/db";
import { AppError } from "@/src/shared/lib/response";
import {
  extractS3KeyFromUrl,
  getPublicFileUrl,
  isManagedS3Key,
  uploadToS3,
  type UploadFolder,
} from "@/src/shared/lib/s3";
import { mediaUploads } from "./schema";

export interface MediaOwner {
  type: "user" | "admin";
  id: string;
}

/**
 * Mengunggah file ke S3 lalu mencatat pemiliknya di `media_uploads`.
 */
export async function uploadMedia(params: {
  file: File;
  folder: UploadFolder;
  owner: MediaOwner;
}) {
  const { file, folder, owner } = params;
  const result = await uploadToS3(file, folder);

  await db.insert(mediaUploads).values({
    key: result.key,
    folder,
    ownerType: owner.type,
    ownerId: owner.id,
    mimeType: result.mimeType,
    sizeBytes: file.size,
  });

  return result;
}

/**
 * Memvalidasi URL aset yang dikirim client:
 * - harus berupa key terkelola aplikasi (`<folder>/<uuidv7>.<ext>`),
 * - berada di folder yang diharapkan,
 * - tercatat sebagai unggahan milik aktor yang sama.
 *
 * Mengembalikan URL kanonik untuk disimpan ke database.
 */
export async function assertOwnedUploadUrl(
  executor: DbExecutor,
  params: {
    url: string;
    folder: UploadFolder;
    owner: MediaOwner;
  }
): Promise<string> {
  const { url, folder, owner } = params;
  const key = extractS3KeyFromUrl(url.trim());

  if (!key || !isManagedS3Key(key) || !key.startsWith(`${folder}/`)) {
    throw new AppError("File unggahan tidak valid", 400);
  }

  const [row] = await executor
    .select({ key: mediaUploads.key })
    .from(mediaUploads)
    .where(
      and(
        eq(mediaUploads.key, key),
        eq(mediaUploads.folder, folder),
        eq(mediaUploads.ownerType, owner.type),
        eq(mediaUploads.ownerId, owner.id)
      )
    )
    .limit(1);

  if (!row) {
    throw new AppError("File unggahan tidak valid atau bukan milik Anda", 403);
  }

  return getPublicFileUrl(key);
}
