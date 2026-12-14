import { NextRequest } from "next/server";
import { requireAdmin } from "@/src/modules/auth";
import { brandSchema, createBrand, listBrands } from "@/src/modules/catalog";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET() {
  try {
    const data = await listBrands();
    return ok(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = brandSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const created = await createBrand(parsed.data);
    return ok(created, "Brand berhasil ditambahkan", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
