import http from "k6/http";
import { check, group, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";
import {
  BASE_URL,
  buildHeaders,
  createSummaryHandler,
  fetchSeedProducts,
  loginCustomerPool,
  pickRandom,
  safeJson,
} from "./lib/config.js";

const ENABLE_MUTATION = __ENV.K6_ENABLE_MUTATION === "true";

const cartMutationDuration = new Trend("tokosedia_cart_mutation_duration", true);
const cartErrorRate = new Rate("tokosedia_cart_error_rate");

/**
 * Cart & Auth Flow Test — menguji alur keranjang terautentikasi.
 * Default: read-only. Set `K6_ENABLE_MUTATION=true` untuk menguji
 * tambah -> ubah kuantitas -> hapus item keranjang (tanpa membuat order).
 *
 * Mendukung multi-akun lewat `K6_CUSTOMER_ACCOUNTS="email1:pass1,email2:pass2"`.
 * Jika hanya 1 akun, setiap VU memetakan produk secara deterministik agar tidak
 * terjadi race condition pada baris `cart_items` yang sama.
 *
 * Jalankan: bun run perf:flow
 */
export const options = {
  vus: Number(__ENV.K6_VUS || 5),
  duration: __ENV.K6_DURATION || "30s",
  thresholds: {
    http_req_failed: ["rate<0.02"],
    http_req_duration: ["p(95)<1000"],
    ...(ENABLE_MUTATION
      ? {
          tokosedia_cart_mutation_duration: ["p(95)<1200"],
          tokosedia_cart_error_rate: ["rate<0.02"],
        }
      : {}),
  },
  tags: {
    test_type: "cart-flow",
    service: "tokosedia",
  },
};

export function setup() {
  const sessionTokens = loginCustomerPool();
  const products = fetchSeedProducts({
    includeVariants: ENABLE_MUTATION,
    inStockOnly: true,
    limit: 20,
    minStockForCart: 2,
  });
  const cartReadyProducts = products.filter((p) => p.isCartReady);

  if (ENABLE_MUTATION && cartReadyProducts.length === 0) {
    console.warn(
      "[k6 setup] Tidak ada produk berstok >= 2 yang siap untuk mutasi keranjang."
    );
  }

  return { sessionTokens, products, cartReadyProducts };
}

export default function (data) {
  if (!data.sessionTokens || data.sessionTokens.length === 0) {
    sleep(1);
    return;
  }

  const sessionToken =
    data.sessionTokens[(__VU - 1) % data.sessionTokens.length];

  const authHeaders = buildHeaders({
    Cookie: `shop_session=${sessionToken}`,
    "Content-Type": "application/json",
  });

  group("Customer Profile & Cart Read", () => {
    const meRes = http.get(`${BASE_URL}/api/auth/me`, {
      headers: authHeaders,
      tags: { name: "GET /api/auth/me" },
    });
    const meOk = check(meRes, { "me 200": (r) => r.status === 200 });
    cartErrorRate.add(!meOk);

    const cartRes = http.get(`${BASE_URL}/api/cart`, {
      headers: authHeaders,
      tags: { name: "GET /api/cart" },
    });
    const cartOk = check(cartRes, { "cart 200": (r) => r.status === 200 });
    cartErrorRate.add(!cartOk);
  });

  if (ENABLE_MUTATION && data.cartReadyProducts.length > 0) {
    // Jika sesi dipakai bersama beberapa VU, pisahkan target produk per VU
    // untuk mencegah race condition pada item keranjang yang sama.
    const isSharedSession = data.sessionTokens.length < Number(__ENV.K6_VUS || 5);
    const product = isSharedSession
      ? data.cartReadyProducts[(__VU - 1) % data.cartReadyProducts.length]
      : pickRandom(data.cartReadyProducts);

    if (product) {
      group("Cart Mutation (Add -> Update -> Delete)", () => {
        const addPayload = JSON.stringify({
          productId: product.id,
          ...(product.firstVariantId
            ? { variantId: product.firstVariantId }
            : {}),
          quantity: 1,
        });

        const addRes = http.post(`${BASE_URL}/api/cart`, addPayload, {
          headers: authHeaders,
          tags: { name: "POST /api/cart" },
        });
        cartMutationDuration.add(addRes.timings.duration);
        const addOk = check(addRes, {
          "add to cart 200/201": (r) => r.status === 200 || r.status === 201,
        });
        cartErrorRate.add(!addOk);

        const cartItemId = safeJson(addRes)?.data?.id;
        if (addOk && cartItemId) {
          const patchRes = http.patch(
            `${BASE_URL}/api/cart`,
            JSON.stringify({ cartItemId, quantity: 2 }),
            {
              headers: authHeaders,
              tags: { name: "PATCH /api/cart" },
            }
          );
          cartMutationDuration.add(patchRes.timings.duration);
          const patchOk = check(patchRes, {
            "patch cart 200": (r) => r.status === 200,
          });
          cartErrorRate.add(!patchOk);

          const delRes = http.del(
            `${BASE_URL}/api/cart?cartItemId=${cartItemId}`,
            null,
            {
              headers: authHeaders,
              tags: { name: "DELETE /api/cart" },
            }
          );
          cartMutationDuration.add(delRes.timings.duration);
          const delOk = check(delRes, {
            "delete cart 200": (r) => r.status === 200,
          });
          cartErrorRate.add(!delOk);
        }
      });
    }
  }

  sleep(1);
}

/**
 * Bersihkan sisa item keranjang yang mungkin tertinggal jika VU berhenti
 * di tengah iterasi saat durasi habis.
 */
export function teardown(data) {
  if (!ENABLE_MUTATION || !data.sessionTokens || data.sessionTokens.length === 0) {
    return;
  }

  const testProductIds = new Set(
    (data.cartReadyProducts || []).map((p) => p.id)
  );

  for (const sessionToken of data.sessionTokens) {
    const authHeaders = buildHeaders({
      Cookie: `shop_session=${sessionToken}`,
    });

    const cartRes = http.get(`${BASE_URL}/api/cart`, {
      headers: authHeaders,
      tags: { name: "GET /api/cart (teardown)" },
    });

    const items = safeJson(cartRes)?.data;
    if (cartRes.status !== 200 || !Array.isArray(items)) continue;

    for (const item of items) {
      if (item?.id && testProductIds.has(item.productId)) {
        http.del(`${BASE_URL}/api/cart?cartItemId=${item.id}`, null, {
          headers: authHeaders,
          tags: { name: "DELETE /api/cart (teardown)" },
        });
      }
    }
  }
}

export const handleSummary = createSummaryHandler("cart-flow");
