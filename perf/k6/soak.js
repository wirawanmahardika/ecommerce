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
} from "./lib/config.js";

const catalogDuration = new Trend("tokosedia_catalog_duration", true);
const authApiDuration = new Trend("tokosedia_auth_api_duration", true);
const ssrDuration = new Trend("tokosedia_ssr_duration", true);
const errorRate = new Rate("tokosedia_error_rate");

const TARGET_VUS = Number(__ENV.K6_VUS || 25);
const STEADY_DURATION = __ENV.K6_DURATION || "15m";

/**
 * Soak / Endurance Test — beban moderat jangka panjang untuk mendeteksi
 * memory leak pada proses Next.js/Bun, degradasi latensi, atau kebocoran
 * koneksi PostgreSQL.
 *
 * Override durasi/VU: K6_DURATION=30m K6_VUS=30 bun run perf:soak
 */
export const options = {
  stages: [
    { duration: "1m", target: TARGET_VUS },
    { duration: STEADY_DURATION, target: TARGET_VUS },
    { duration: "1m", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<800", "p(99)<1500"],
    tokosedia_catalog_duration: ["p(95)<600"],
    tokosedia_auth_api_duration: ["p(95)<700"],
    tokosedia_ssr_duration: ["p(95)<1000"],
    tokosedia_error_rate: ["rate<0.01"],
  },
  tags: {
    test_type: "soak",
    service: "tokosedia",
  },
};

export function setup() {
  const products = fetchSeedProducts({ inStockOnly: true, limit: 20 });
  const sessionTokens = loginCustomerPool();
  return { products, sessionTokens };
}

export default function (data) {
  const headers = buildHeaders();
  const product = pickRandom(data.products);
  const hasAuth =
    Array.isArray(data.sessionTokens) && data.sessionTokens.length > 0;

  group("Soak Storefront & API", () => {
    const listRes = http.get(
      `${BASE_URL}/api/products?page=1&limit=12&inStock=true`,
      {
        headers,
        tags: { name: "GET /api/products (browse)" },
      }
    );
    catalogDuration.add(listRes.timings.duration);
    const listOk = check(listRes, { "products 200": (r) => r.status === 200 });
    errorRate.add(!listOk);

    if (product) {
      const detailRes = http.get(`${BASE_URL}/api/products/${product.slug}`, {
        headers,
        tags: { name: "GET /api/products/:slug" },
      });
      catalogDuration.add(detailRes.timings.duration);
      const detailOk = check(detailRes, {
        "detail 200": (r) => r.status === 200,
      });
      errorRate.add(!detailOk);

      if (Math.random() < 0.2) {
        const ssrRes = http.get(`${BASE_URL}/toko/${product.slug}`, {
          tags: { name: "GET /toko/:slug" },
        });
        ssrDuration.add(ssrRes.timings.duration);
        const ssrOk = check(ssrRes, { "ssr 200": (r) => r.status === 200 });
        errorRate.add(!ssrOk);
      }
    }
  });

  if (hasAuth && Math.random() < 0.3) {
    const sessionToken =
      data.sessionTokens[(__VU - 1) % data.sessionTokens.length];
    const authHeaders = buildHeaders({
      Cookie: `shop_session=${sessionToken}`,
    });

    group("Soak Authenticated Read", () => {
      const meRes = http.get(`${BASE_URL}/api/auth/me`, {
        headers: authHeaders,
        tags: { name: "GET /api/auth/me" },
      });
      authApiDuration.add(meRes.timings.duration);
      const meOk = check(meRes, { "me 200": (r) => r.status === 200 });
      errorRate.add(!meOk);

      const cartRes = http.get(`${BASE_URL}/api/cart`, {
        headers: authHeaders,
        tags: { name: "GET /api/cart" },
      });
      authApiDuration.add(cartRes.timings.duration);
      const cartOk = check(cartRes, { "cart 200": (r) => r.status === 200 });
      errorRate.add(!cartOk);
    });
  }

  sleep(Math.random() * 1.5 + 1);
}

export const handleSummary = createSummaryHandler("soak");
