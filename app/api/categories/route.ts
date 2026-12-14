import { NextRequest } from "next/server";
import { requireAdmin } from "@/src/modules/auth";
import {
  categorySchema,
  createCategory,
  listCategories,
} from "@/src/modules/catalog";
import { fail, handleApiError, ok } from "@/src/shared/lib/response";

export async function GET(req: NextRequest) {
  try {
    const asTree = req.nextUrl.searchParams.get("tree") === "true";
    const data = await listCategories(asTree);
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
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const created = await createCategory(parsed.data);
    return ok(created, "Kategori berhasil ditambahkan", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
