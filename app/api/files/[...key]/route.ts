import { NextRequest, NextResponse } from "next/server";
import {
  getPresignedFileUrl,
  getPublicFileUrl,
  getS3Client,
} from "@/src/shared/lib/s3";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    const objectKey = key.join("/");

    // Offload media delivery directly to CDN/public bucket if configured
    if (process.env.S3_PUBLIC_URL?.trim()) {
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
      const presignedUrl = getPresignedFileUrl(objectKey, 3600);
      return NextResponse.redirect(presignedUrl, {
        status: 302,
        headers: {
          "Cache-Control": "private, max-age=300",
        },
      });
    }

    const s3 = getS3Client();
    const s3File = s3.file(objectKey);

    if (!(await s3File.exists())) {
      return new NextResponse("File not found", { status: 404 });
    }

    const bytes = await s3File.bytes();
    const stat = await s3File.stat();

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": stat.type || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    console.error("S3 read error:", err);
    return new NextResponse("Failed to fetch file", { status: 500 });
  }
}
