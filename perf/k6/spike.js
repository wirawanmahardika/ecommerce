import http from "k6/http";
import { check, sleep } from "k6";
import {
  BASE_URL,
  buildHeaders,
  fetchSeedProducts,
  pickRandom,
} from "./lib/config.js";

/**
 * Spike Test — simulasi lonjakan mendadak (mis. promo / flash sale)
 * dari 5 VU ke 120 VU dalam 10 detik, lalu turun kembali.
 * Jalankan: bun run perf:spike
 */
export const options = {
  stages: [
    { duration: "15s", target: 5 },
    { duration: "10s", target: 120 },
    { duration: "30s", target: 120 },
    { duration: "15s", target: 5 },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<2500"],
  },
  tags: {
    test_type: "spike",
    service: "tokosedia",
  },
};

export function setup() {
  return { products: fetchSeedProducts() };
}

export default function (data) {
  const headers = buildHeaders();
  const listRes = http.get(`${BASE_URL}/api/products?featured=true&limit=12`, {
    headers,
    tags: { name: "GET /api/products (featured)" },
  });
  check(listRes, { "featured 200": (r) => r.status === 200 });

  const product = pickRandom(data.products);
  if (product) {
    const detailRes = http.get(`${BASE_URL}/api/products/${product.slug}`, {
      headers,
      tags: { name: "GET /api/products/:slug" },
    });
    check(detailRes, { "detail 200": (r) => r.status === 200 });
  }

  sleep(0.3);
}
