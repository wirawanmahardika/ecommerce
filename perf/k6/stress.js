import http from "k6/http";
import { check, sleep } from "k6";
import {
  BASE_URL,
  buildHeaders,
  createSummaryHandler,
  fetchSeedProducts,
  pickRandom,
} from "./lib/config.js";

/**
 * Stress Test — menaikkan beban bertahap sampai 150 VU untuk menemukan
 * batas kapasitas server Next.js/Bun dan connection pool PostgreSQL.
 * Jalankan: bun run perf:stress
 */
export const options = {
  stages: [
    { duration: "30s", target: 25 },
    { duration: "45s", target: 60 },
    { duration: "45s", target: 100 },
    { duration: "45s", target: 150 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<2000"],
  },
  tags: {
    test_type: "stress",
    service: "tokosedia",
  },
};

export function setup() {
  return { products: fetchSeedProducts({ inStockOnly: true, limit: 20 }) };
}

export default function (data) {
  const headers = buildHeaders();
  const product = pickRandom(data.products);

  const requests = [
    [
      "GET",
      `${BASE_URL}/api/products?page=1&limit=20&inStock=true`,
      null,
      { headers, tags: { name: "GET /api/products" } },
    ],
    [
      "GET",
      `${BASE_URL}/api/categories?tree=true`,
      null,
      { headers, tags: { name: "GET /api/categories" } },
    ],
    [
      "GET",
      `${BASE_URL}/api/settings`,
      null,
      { headers, tags: { name: "GET /api/settings" } },
    ],
  ];

  if (product) {
    requests.push([
      "GET",
      `${BASE_URL}/api/products/${product.slug}`,
      null,
      { headers, tags: { name: "GET /api/products/:slug" } },
    ]);
  }

  const responses = http.batch(requests);
  for (const res of responses) {
    check(res, {
      "status is 200": (r) => r.status === 200,
    });
  }

  sleep(0.5);
}

export const handleSummary = createSummaryHandler("stress");
