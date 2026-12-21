import { describe, expect, spyOn, test } from "bun:test";
import {
  isValidWhatsAppPhone,
  normalizeWhatsAppPhone,
} from "@/src/shared/lib/phone";
import {
  detectImageMime,
  extractS3KeyFromUrl,
  isManagedS3Key,
  isUploadFolder,
} from "@/src/shared/lib/s3";
import {
  AppError,
  buildPaginationMeta,
  handleApiError,
  parsePagination,
} from "@/src/shared/lib/response";

describe("phone utilities", () => {
  test("normalizeWhatsAppPhone normalizes local and international formats", () => {
    expect(normalizeWhatsAppPhone("0812-3456-7890")).toBe("6281234567890");
    expect(normalizeWhatsAppPhone("+62 812 3456 7890")).toBe("6281234567890");
    expect(normalizeWhatsAppPhone("81234567890")).toBe("6281234567890");
    expect(normalizeWhatsAppPhone("6281234567890")).toBe("6281234567890");
  });

  test("isValidWhatsAppPhone enforces 10-15 digits", () => {
    expect(isValidWhatsAppPhone("6281234567890")).toBe(true);
    expect(isValidWhatsAppPhone("628123456")).toBe(false);
    expect(isValidWhatsAppPhone("62812345678901234")).toBe(false);
    expect(isValidWhatsAppPhone("62812abc7890")).toBe(false);
  });
});

describe("s3 upload security helpers", () => {
  test("detectImageMime identifies JPEG, PNG, GIF, WebP and rejects non-images", () => {
    expect(detectImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      "image/jpeg"
    );
    expect(
      detectImageMime(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      )
    ).toBe("image/png");
    expect(
      detectImageMime(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))
    ).toBe("image/gif");
    expect(
      detectImageMime(
        new Uint8Array([
          0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42,
          0x50,
        ])
      )
    ).toBe("image/webp");
    // HTML / SVG / executable payload must be rejected
    expect(detectImageMime(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    expect(detectImageMime(new Uint8Array([0x25, 0x50, 0x44, 0x46]))).toBeNull();
  });

  test("isManagedS3Key validates strict folder + UUIDv7 + image extension", () => {
    const validKey = `payments/${Bun.randomUUIDv7()}.webp`;
    expect(isManagedS3Key(validKey)).toBe(true);
    expect(isManagedS3Key("payments/../secret.png")).toBe(false);
    expect(isManagedS3Key("unknown/0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b.webp")).toBe(
      false
    );
    expect(isManagedS3Key("products/0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b.svg")).toBe(
      false
    );
  });

  test("extractS3KeyFromUrl extracts managed key and ignores query strings", () => {
    expect(
      extractS3KeyFromUrl("/api/files/products/abc.webp?v=123")
    ).toBe("products/abc.webp");
    expect(extractS3KeyFromUrl("https://evil.example.com/a.jpg")).toBeNull();
    expect(extractS3KeyFromUrl(null)).toBeNull();
  });

  test("isUploadFolder whitelists allowed folders only", () => {
    expect(isUploadFolder("products")).toBe(true);
    expect(isUploadFolder("payments")).toBe(true);
    expect(isUploadFolder("returns")).toBe(true);
    expect(isUploadFolder("etc")).toBe(false);
  });
});

describe("response & pagination utilities", () => {
  test("parsePagination applies defaults, bounds, and offset", () => {
    expect(parsePagination(new URLSearchParams("page=3&limit=25"))).toEqual({
      page: 3,
      limit: 25,
      offset: 50,
    });
    expect(parsePagination(new URLSearchParams("page=-2&limit=500"), 20, 100)).toEqual({
      page: 1,
      limit: 100,
      offset: 0,
    });
    expect(parsePagination(new URLSearchParams("page=abc&limit=0"), 15)).toEqual({
      page: 1,
      limit: 15,
      offset: 0,
    });
  });

  test("buildPaginationMeta computes totalPages and navigation flags", () => {
    expect(buildPaginationMeta(0, 1, 20)).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    });
    expect(buildPaginationMeta(45, 2, 20)).toEqual({
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });
  });

  test("handleApiError maps AppError, Postgres errors, and hides unknown internals", async () => {
    const errorSpy = spyOn(console, "error").mockImplementation(() => {});
    try {
      const appRes = handleApiError(new AppError("Stok habis", 400));
      expect(appRes.status).toBe(400);
      expect((await appRes.json()).message).toBe("Stok habis");

      const dupRes = handleApiError({ code: "23505" });
      expect(dupRes.status).toBe(409);

      const fkRes = handleApiError({ code: "23503" });
      expect(fkRes.status).toBe(409);

      const unknownRes = handleApiError(new Error("sensitive internal stack"));
      expect(unknownRes.status).toBe(500);
      const unknownBody = await unknownRes.json();
      expect(unknownBody.message).toBe("Terjadi kesalahan pada server");
      expect(JSON.stringify(unknownBody)).not.toContain("sensitive internal");
      expect(errorSpy).toHaveBeenCalledTimes(4);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
