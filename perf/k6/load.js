import http from "k6/http";
import { check, group, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";
import {
  BASE_URL,
  buildHeaders,
  createSummaryHandler,
  fetchSeedCategories,
  fetchSeedProducts,
  loginCustomerPool,
  pickRandom,
  safeJson,
} from "./lib/config.js";

const catalogDuration = new Trend("tokosedia_catalog_duration", true);
const authApiDuration = new Trend("tokosedia_auth_api_duration", true);
const ssrDuration = new Trend("tokosedia_ssr_duration", true);
const errorRate = new Rate("tokosedia_error_rate");

const SEARCH_KEYWORDS = ["nike", "adidas", "sepatu", "baju", "celana", "gucci"];
const SORT_MODES = ["newest", "price_asc", "price_desc"];
const PRICE_RANGES = [
  { min: 50000, max: 500000 },
  { min: 100000, max: 1500000 },
  { min: 250000, max: 3000000 },
];

const USE_ARRIVAL_RATE = __ENV.K6_EXECUTOR === "arrival-rate";

/**
 * Load Test — simulasi traffic harian normal hingga sibuk.
 * 75% browsing storefront publik (katalog, filter kompleks, SSR), 25% aktivitas customer login (read-only).
 *
 * Mode default: `ramping-vus` (hingga 50 VU).
 * Set `K6_EXECUTOR=arrival-rate` untuk mode RPS konstan (`ramping-arrival-rate`)
 * guna menghindari coordinated omission.
 *
 * Jalankan: bun run perf:load
 */
export const options = {
  ...(USE_ARRIVAL_RATE
    ? {
        scenarios: {
          load_rps: {
            executor: "ramping-arrival-rate",
            startRate: 5,
            timeUnit: "1s",
            preAllocatedVUs: 30,
            maxVUs: 100,
            stages: [
              { duration: "30s", target: 15 },
              { duration: "1m", target: 35 },
              { duration: "1m", target: 50 },
              { duration: "30s", target: 0 },
            ],
          },
        },
      }
    : {
        stages: [
          { duration: "30s", target: 15 },
          { duration: "1m", target: 35 },
          { duration: "1m", target: 50 },
          { duration: "30s", target: 0 },
        ],
      }),
  thresholds: {
    http_req_failed: ["rate<0.02"],
    http_req_duration: ["p(95)<800", "p(99)<1500"],
    tokosedia_catalog_duration: ["p(95)<600"],
    tokosedia_auth_api_duration: ["p(95)<700"],
    tokosedia_ssr_duration: ["p(95)<1000"],
    tokosedia_error_rate: ["rate<0.02"],
  },
  tags: {
    test_type: "load",
    service: "tokosedia",
  },
};

export function setup() {
  const products = fetchSeedProducts({ inStockOnly: true, limit: 20 });
  const categories = fetchSeedCategories();
  const sessionTokens = loginCustomerPool();
  return { products, categories, sessionTokens };
}

export default function (data) {
  const headers = buildHeaders();
  const hasAuth =
    Array.isArray(data.sessionTokens) && data.sessionTokens.length > 0;
  const isAuthenticatedFlow = hasAuth && Math.random() < 0.25;

  if (isAuthenticatedFlow) {
    const sessionToken =
      data.sessionTokens[(__VU - 1) % data.sessionTokens.length];
    const authHeaders = buildHeaders({
      Cookie: `shop_session=${sessionToken}`,
    });

    group("Authenticated Customer Read Flow", () => {
      const meRes = http.get(`${BASE_URL}/api/auth/me`, {
        headers: authHeaders,
        tags: { name: "GET /api/auth/me" },
      });
      authApiDuration.add(meRes.timings.duration);
      const meOk = check(meRes, { "auth/me 200": (r) => r.status === 200 });
      errorRate.add(!meOk);

      const cartRes = http.get(`${BASE_URL}/api/cart`, {
        headers: authHeaders,
        tags: { name: "GET /api/cart" },
      });
      authApiDuration.add(cartRes.timings.duration);
      const cartOk = check(cartRes, { "cart 200": (r) => r.status === 200 });
      errorRate.add(!cartOk);

      const wishRes = http.get(`${BASE_URL}/api/wishlist`, {
        headers: authHeaders,
        tags: { name: "GET /api/wishlist" },
      });
      authApiDuration.add(wishRes.timings.duration);
      const wishOk = check(wishRes, {
        "wishlist 200": (r) => r.status === 200,
      });
      errorRate.add(!wishOk);

      const notifRes = http.get(`${BASE_URL}/api/notifications?limit=10`, {
        headers: authHeaders,
        tags: { name: "GET /api/notifications" },
      });
      authApiDuration.add(notifRes.timings.duration);
      const notifOk = check(notifRes, {
        "notifications 200": (r) => r.status === 200,
      });
      errorRate.add(!notifOk);

      const ordersRes = http.get(`${BASE_URL}/api/orders?page=1&limit=10`, {
        headers: authHeaders,
        tags: { name: "GET /api/orders" },
      });
      authApiDuration.add(ordersRes.timings.duration);
      const ordersOk = check(ordersRes, {
        "orders 200": (r) => r.status === 200,
      });
      errorRate.add(!ordersOk);
    });
  } else {
    group("Storefront Browsing Flow", () => {
      const sort = pickRandom(SORT_MODES);
      const page = Math.random() < 0.7 ? 1 : 2;
      const listRes = http.get(
        `${BASE_URL}/api/products?page=${page}&limit=12&inStock=true&sort=${sort}`,
        {
          headers,
          tags: { name: "GET /api/products (browse)" },
        }
      );
      catalogDuration.add(listRes.timings.duration);
      const listOk = check(listRes, {
        "products list 200": (r) => r.status === 200,
        "products list valid": (r) => Array.isArray(safeJson(r)?.data),
      });
      errorRate.add(!listOk);

      // Filter katalog kompleks (kategori + rentang harga) untuk menguji indeks & COUNT(*) DB
      const category = pickRandom(data.categories);
      const priceRange = pickRandom(PRICE_RANGES);
      const filterParams = [
        `minPrice=${priceRange.min}`,
        `maxPrice=${priceRange.max}`,
        "inStock=true",
        "limit=12",
      ];
      if (category) {
        filterParams.push(`categoryIds=${category.id}`);
      }
      const filterRes = http.get(
        `${BASE_URL}/api/products?${filterParams.join("&")}`,
        {
          headers,
          tags: { name: "GET /api/products (filter)" },
        }
      );
      catalogDuration.add(filterRes.timings.duration);
      const filterOk = check(filterRes, {
        "products filter 200": (r) => r.status === 200,
      });
      errorRate.add(!filterOk);

      const keyword = pickRandom(SEARCH_KEYWORDS);
      const searchRes = http.get(
        `${BASE_URL}/api/products?q=${encodeURIComponent(keyword)}&limit=12`,
        {
          headers,
          tags: { name: "GET /api/products (search)" },
        }
      );
      catalogDuration.add(searchRes.timings.duration);
      const searchOk = check(searchRes, {
        "products search 200": (r) => r.status === 200,
      });
      errorRate.add(!searchOk);

      const product = pickRandom(data.products);
      if (product) {
        const detailRes = http.get(`${BASE_URL}/api/products/${product.slug}`, {
          headers,
          tags: { name: "GET /api/products/:slug" },
        });
        catalogDuration.add(detailRes.timings.duration);
        const detailOk = check(detailRes, {
          "product detail 200": (r) => r.status === 200,
        });
        errorRate.add(!detailOk);

        // 25% kunjungan juga merender halaman SSR detail produk
        if (Math.random() < 0.25) {
          const ssrRes = http.get(`${BASE_URL}/toko/${product.slug}`, {
            tags: { name: "GET /toko/:slug" },
          });
          ssrDuration.add(ssrRes.timings.duration);
          const ssrOk = check(ssrRes, {
            "ssr product detail 200": (r) => r.status === 200,
          });
          errorRate.add(!ssrOk);
        }
      }

      const catRes = http.get(`${BASE_URL}/api/categories?tree=true`, {
        headers,
        tags: { name: "GET /api/categories" },
      });
      catalogDuration.add(catRes.timings.duration);
      const catOk = check(catRes, {
        "categories 200": (r) => r.status === 200,
      });
      errorRate.add(!catOk);
    });
  }

  if (!USE_ARRIVAL_RATE) {
    sleep(Math.random() * 1.5 + 0.5);
  }
}

export const handleSummary = createSummaryHandler("load");
