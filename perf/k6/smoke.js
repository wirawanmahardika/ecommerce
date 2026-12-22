import http from "k6/http";
import { check, group, sleep } from "k6";
import {
  BASE_URL,
  buildHeaders,
  createSummaryHandler,
  fetchSeedProducts,
  pickRandom,
  safeJson,
} from "./lib/config.js";

/**
 * Smoke Test — verifikasi cepat bahwa endpoint inti sehat & responsif.
 * Jalankan: bun run perf:smoke
 */
export const options = {
  vus: Number(__ENV.K6_VUS || 1),
  duration: __ENV.K6_DURATION || "20s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500", "p(99)<1000"],
    checks: ["rate>0.99"],
  },
  tags: {
    test_type: "smoke",
    service: "tokosedia",
  },
};

export function setup() {
  const products = fetchSeedProducts({ inStockOnly: true, limit: 20 });
  return { products };
}

export default function (data) {
  const headers = buildHeaders();
  const product = pickRandom(data.products);

  group("Health & Store Settings", () => {
    const healthRes = http.get(`${BASE_URL}/api/health`, {
      headers,
      tags: { name: "GET /api/health" },
    });
    check(healthRes, {
      "health status 200": (r) => r.status === 200,
      "health db ok": (r) => safeJson(r)?.data?.checks?.database?.status === "ok",
    });

    const settingsRes = http.get(`${BASE_URL}/api/settings`, {
      headers,
      tags: { name: "GET /api/settings" },
    });
    check(settingsRes, {
      "settings status 200": (r) => r.status === 200,
      "settings success true": (r) => safeJson(r)?.success === true,
    });
  });

  group("Catalog APIs", () => {
    const catRes = http.get(`${BASE_URL}/api/categories?tree=true`, {
      headers,
      tags: { name: "GET /api/categories" },
    });
    check(catRes, {
      "categories status 200": (r) => r.status === 200,
    });

    const prodRes = http.get(`${BASE_URL}/api/products?page=1&limit=12`, {
      headers,
      tags: { name: "GET /api/products" },
    });
    check(prodRes, {
      "products status 200": (r) => r.status === 200,
      "products array": (r) => Array.isArray(safeJson(r)?.data),
    });

    if (product) {
      const detailRes = http.get(`${BASE_URL}/api/products/${product.slug}`, {
        headers,
        tags: { name: "GET /api/products/:slug" },
      });
      check(detailRes, {
        "product detail status 200": (r) => r.status === 200,
      });
    }
  });

  group("Storefront Pages (SSR)", () => {
    const homeRes = http.get(`${BASE_URL}/`, {
      tags: { name: "GET /" },
    });
    check(homeRes, {
      "home status 200": (r) => r.status === 200,
    });

    const tokoRes = http.get(`${BASE_URL}/toko`, {
      tags: { name: "GET /toko" },
    });
    check(tokoRes, {
      "toko status 200": (r) => r.status === 200,
    });

    if (product) {
      const ssrDetailRes = http.get(`${BASE_URL}/toko/${product.slug}`, {
        tags: { name: "GET /toko/:slug" },
      });
      check(ssrDetailRes, {
        "toko detail status 200": (r) => r.status === 200,
      });
    }
  });

  sleep(1);
}

export const handleSummary = createSummaryHandler("smoke");
