import { NextRequest } from "next/server";
import { requireAdmin, requireAnyActor } from "@/src/modules/auth";
import { uploadMedia } from "@/src/modules/media";
import { checkRateLimits } from "@/src/modules/rate-limit";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";
import {
  IMAGE_MIME_EXTENSIONS,
  isUploadFolder,
  type UploadFolder,
} from "@/src/shared/lib/s3";

const ALLOWED_TYPES = new Set<string>([
  ...Object.keys(IMAGE_MIME_EXTENSIONS),
  "image/jpg",
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const USER_UPLOAD_FOLDERS = new Set<UploadFolder>([
  "avatars",
  "payments",
  "returns",
]);

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") ?? "products");
    const folder: UploadFolder = isUploadFolder(folderRaw)
      ? folderRaw
      : "products";

    const auth = USER_UPLOAD_FOLDERS.has(folder)
      ? await requireAnyActor()
      : await requireAdmin();
    if (auth.error) return auth.error;

    if (auth.user.role !== "admin") {
      const limited = await checkRateLimits([
        {
          scope: "upload_user",
          identifier: auth.user.id,
          limit: 30,
          windowSeconds: 10 * 60,
        },
      ]);
      if (limited) return limited;
    }

    if (!(file instanceof File) || file.size === 0) {
      return fail("File gambar wajib diunggah", 400);
    }
    // Pemeriksaan awal berdasarkan header; validasi sebenarnya memakai magic bytes
    if (!ALLOWED_TYPES.has(file.type)) {
      return fail("Format gambar harus JPG, PNG, WebP, atau GIF", 400);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return fail("Ukuran file maksimal 5MB", 400);
    }

    const result = await uploadMedia({
      file,
      folder,
      owner: { type: auth.user.role, id: auth.user.id },
    });
    return ok(result, "Berhasil mengunggah file ke S3", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
