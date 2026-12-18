import { NextRequest, NextResponse } from "next/server";
import { requireAnyActor } from "@/src/modules/auth";
import {
  canUserAccessPaymentProof,
  canUserAccessReturnEvidence,
} from "@/src/modules/orders";
import { fail } from "@/src/shared/lib/response";
import {
  getPresignedFileUrl,
  getPublicFileUrl,
  getS3Client,
  IMAGE_MIME_EXTENSIONS,
  isUploadFolder,
  PRIVATE_UPLOAD_FOLDERS,
} from "@/src/shared/lib/s3";

const ALLOWED_RESPONSE_MIMES = new Set<string>(
  Object.keys(IMAGE_MIME_EXTENSIONS)
);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    if (
      key.length < 2 ||
      key.some(
        (seg) => !seg || seg === "." || seg === ".." || seg.includes("\\")
      )
    ) {
      return new NextResponse("Invalid file key", { status: 400 });
    }

    const folder = key[0];
    if (!isUploadFolder(folder)) {
      return new NextResponse("File not found", { status: 404 });
    }

    const objectKey = key.join("/");
    const isPrivateFile = PRIVATE_UPLOAD_FOLDERS.has(folder);

    if (isPrivateFile) {
      const auth = await requireAnyActor();
      if (auth.error) return auth.error;

      if (auth.user.role !== "admin") {
        const allowed =
          folder === "payments"
            ? await canUserAccessPaymentProof(auth.user.id, objectKey)
            : await canUserAccessReturnEvidence(auth.user.id, objectKey);
        if (!allowed) {
          return fail("Tidak memiliki izin mengakses file ini", 403);
        }
      }
    }

    // Offload public media delivery directly to CDN/public bucket if configured
    if (!isPrivateFile && process.env.S3_PUBLIC_URL?.trim()) {
      return NextResponse.redirect(getPublicFileUrl(objectKey), {
        status: 302,
        headers: {
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    // Optional presigned URL redirect to bypass Next.js server bandwidth
    const usePresigned =
      req.nextUrl.searchParams.get("mode") === "presigned" ||
      process.env.S3_USE_PRESIGNED_REDIRECT === "true";

    if (usePresigned) {
      const presignedUrl = getPresignedFileUrl(
        objectKey,
        isPrivateFile ? 300 : 3600
      );
      return NextResponse.redirect(presignedUrl, {
        status: 302,
        headers: {
          "Cache-Control": isPrivateFile
            ? "private, no-store"
            : "private, max-age=300",
        },
      });
    }

    const s3 = getS3Client();
    const s3File = s3.file(objectKey);

    if (!(await s3File.exists())) {
      return new NextResponse("File not found", { status: 404 });
    }

    const stat = await s3File.stat();
    const safeContentType =
      stat.type && ALLOWED_RESPONSE_MIMES.has(stat.type)
        ? stat.type
        : "application/octet-stream";

    return new NextResponse(s3File.stream(), {
      headers: {
        "Content-Type": safeContentType,
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": isPrivateFile
          ? "private, no-store"
          : "public, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    console.error("S3 read error:", err);
    return new NextResponse("Failed to fetch file", { status: 500 });
  }
}
