import http from "k6/http";
import { check, group, sleep } from "k6";
import {
  BASE_URL,
  buildHeaders,
  fetchSeedProducts,
  loginCustomerOnce,
  pickRandom,
  safeJson,
} from "./lib/config.js";

const ENABLE_MUTATION = __ENV.K6_ENABLE_MUTATION === "true";

/**
 * Cart & Auth Flow Test — menguji alur keranjang terautentikasi.
 * Default: read-only. Set `K6_ENABLE_MUTATION=true` untuk menguji
 * tambah → ubah kuantitas → hapus item keranjang (tanpa membuat order).
 * Jalankan: bun run perf:flow
 */
export const options = {
  vus: Number(__ENV.K6_VUS || 5),
  duration: __ENV.K6_DURATION || "30s",
  thresholds: {
    http_req_failed: ["rate<0.02"],
    http_req_duration: ["p(95)<1000"],
  },
  tags: {
    test_type: "cart-flow",
    service: "tokosedia",
  },
};

export function setup() {
  const sessionToken = loginCustomerOnce();
  const products = fetchSeedProducts();
  return { sessionToken, products };
}

export default function (data) {
  if (!data.sessionToken) {
    sleep(1);
    return;
  }

  const authHeaders = buildHeaders({
    Cookie: `shop_session=${data.sessionToken}`,
    "Content-Type": "application/json",
  });

  group("Customer Profile & Cart Read", () => {
    const meRes = http.get(`${BASE_URL}/api/auth/me`, {
      headers: authHeaders,
      tags: { name: "GET /api/auth/me" },
    });
    check(meRes, { "me 200": (r) => r.status === 200 });

    const cartRes = http.get(`${BASE_URL}/api/cart`, {
      headers: authHeaders,
      tags: { name: "GET /api/cart" },
    });
    check(cartRes, { "cart 200": (r) => r.status === 200 });
  });

  if (ENABLE_MUTATION) {
    const product = pickRandom(data.products);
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
        const addOk = check(addRes, {
          "add to cart 200/201": (r) => r.status === 200 || r.status === 201,
        });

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
          check(patchRes, { "patch cart 200": (r) => r.status === 200 });

          const delRes = http.del(
            `${BASE_URL}/api/cart?cartItemId=${cartItemId}`,
            null,
            {
              headers: authHeaders,
              tags: { name: "DELETE /api/cart" },
            }
          );
          check(delRes, { "delete cart 200": (r) => r.status === 200 });
        }
      });
    }
  }

  sleep(1);
}
