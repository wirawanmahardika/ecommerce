import { NextRequest } from "next/server";
import { getAdminSessionUser, requireAdmin } from "@/src/modules/auth";
import {
  createProduct,
  listProducts,
  productSchema,
} from "@/src/modules/catalog";
import {
  fail,
  handleApiError,
  ok,
  okPaginated,
  parsePagination,
} from "@/src/shared/lib/response";

function parseIdList(value: string | null): number[] | undefined {
  if (!value) return undefined;
  const ids = value
    .split(",")
    .map((n) => parseInt(n, 10))
    .filter((n) => !Number.isNaN(n));
  return ids.length > 0 ? ids : undefined;
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const pagination = parsePagination(sp, 20, 100);

    const minPriceRaw = sp.get("minPrice");
    const maxPriceRaw = sp.get("maxPrice");

    const wantsInactive =
      sp.get("includeInactive") === "true" ||
      sp.get("status") === "inactive" ||
      sp.get("status") === "all";
    const adminUser = wantsInactive ? await getAdminSessionUser() : null;
    const isAdmin = Boolean(adminUser);

    const statusParam = sp.get("status");
    const isActiveFilter =
      isAdmin && statusParam === "inactive"
        ? false
        : isAdmin && statusParam === "active"
          ? true
          : undefined;

    const { items, meta } = await listProducts(
      {
        q: sp.get("q"),
        categoryIds: parseIdList(sp.get("categoryIds")),
        brandIds: parseIdList(sp.get("brandIds")),
        minPrice: minPriceRaw ? parseInt(minPriceRaw, 10) : null,
        maxPrice: maxPriceRaw ? parseInt(maxPriceRaw, 10) : null,
        featured: sp.get("featured") === "true",
        inStock: sp.get("inStock") === "true",
        includeInactive: isAdmin && wantsInactive,
        isActive: isActiveFilter,
        sort: sp.get("sort"),
      },
      pagination
    );

    return okPaginated(items, meta);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Data tidak valid", 400);
    }

    const created = await createProduct(parsed.data);
    return ok(created, "Produk berhasil ditambahkan", 201);
  } catch (err) {
    return handleApiError(err);
  }
}
