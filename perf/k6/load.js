import http from "k6/http";
import { check, group, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";
import {
  BASE_URL,
  buildHeaders,
  fetchSeedProducts,
  loginCustomerOnce,
  pickRandom,
  safeJson,
} from "./lib/config.js";

const catalogDuration = new Trend("tokosedia_catalog_duration", true);
const authApiDuration = new Trend("tokosedia_auth_api_duration", true);
const errorRate = new Rate("tokosedia_error_rate");

const SEARCH_KEYWORDS = ["nike", "adidas", "sepatu", "baju", "celana", "gucci"];
const SORT_MODES = ["newest", "price_asc", "price_desc", "rating"];

/**
 * Load Test — simulasi traffic harian normal hingga sibuk.
 * 75% browsing storefront publik, 25% aktivitas customer login (read-only).
 * Jalankan: bun run perf:load
 */
export const options = {
  stages: [
    { duration: "30s", target: 15 },
    { duration: "1m", target: 35 },
    { duration: "1m", target: 50 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.02"],
    http_req_duration: ["p(95)<800", "p(99)<1500"],
    tokosedia_catalog_duration: ["p(95)<600"],
    tokosedia_auth_api_duration: ["p(95)<700"],
    tokosedia_error_rate: ["rate<0.02"],
  },
  tags: {
    test_type: "load",
    service: "tokosedia",
  },
};

export function setup() {
  const products = fetchSeedProducts();
  const sessionToken = loginCustomerOnce();
  return { products, sessionToken };
}

export default function (data) {
  const headers = buildHeaders();
  const isAuthenticatedFlow = Boolean(data.sessionToken) && Math.random() < 0.25;

  if (isAuthenticatedFlow) {
    const authHeaders = buildHeaders({
      Cookie: `shop_session=${data.sessionToken}`,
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
      const wishOk = check(wishRes, { "wishlist 200": (r) => r.status === 200 });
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
      const listRes = http.get(
        `${BASE_URL}/api/products?page=1&limit=12&inStock=true&sort=${sort}`,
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

  sleep(Math.random() * 1.5 + 0.5);
}
