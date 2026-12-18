import { NextRequest } from "next/server";
import { requireAdmin, requireAnyActor } from "@/src/modules/auth";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";
import { uploadToS3 } from "@/src/shared/lib/s3";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_FOLDERS = new Set([
  "products",
  "categories",
  "brands",
  "avatars",
  "payments",
  "returns",
  "store",
]);

const USER_UPLOAD_FOLDERS = new Set(["avatars", "payments", "returns"]);

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const folderRaw = String(formData.get("folder") ?? "products");
    const folder = ALLOWED_FOLDERS.has(folderRaw)
      ? (folderRaw as
          | "products"
          | "categories"
          | "brands"
          | "avatars"
          | "payments"
          | "returns"
          | "store")
      : "products";

    const auth = USER_UPLOAD_FOLDERS.has(folder)
      ? await requireAnyActor()
      : await requireAdmin();
    if (auth.error) return auth.error;

    if (!file || file.size === 0) {
      return fail("File gambar wajib diunggah", 400);
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return fail("Format gambar harus JPG, PNG, WebP, atau GIF", 400);
    }
    if (file.size > 5 * 1024 * 1024) {
      return fail("Ukuran file maksimal 5MB", 400);
    }

    const result = await uploadToS3(file, folder);
    return ok(result, "Berhasil mengunggah file ke S3", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
