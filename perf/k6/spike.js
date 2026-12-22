import http from "k6/http";
import { check, sleep } from "k6";
import {
  BASE_URL,
  buildHeaders,
  createSummaryHandler,
  fetchSeedProducts,
  pickRandom,
} from "./lib/config.js";

const USE_ARRIVAL_RATE = __ENV.K6_EXECUTOR === "arrival-rate";

/**
 * Spike Test — simulasi lonjakan mendadak (mis. promo / flash sale)
 * dari 5 VU ke 120 VU dalam 10 detik, lalu turun kembali.
 * Set `K6_EXECUTOR=arrival-rate` untuk menguji lonjakan RPS konstan.
 * Jalankan: bun run perf:spike
 */
export const options = {
  ...(USE_ARRIVAL_RATE
    ? {
        scenarios: {
          spike_rps: {
            executor: "ramping-arrival-rate",
            startRate: 10,
            timeUnit: "1s",
            preAllocatedVUs: 50,
            maxVUs: 200,
            stages: [
              { duration: "15s", target: 10 },
              { duration: "10s", target: 150 },
              { duration: "30s", target: 150 },
              { duration: "15s", target: 10 },
              { duration: "10s", target: 0 },
            ],
          },
        },
      }
    : {
        stages: [
          { duration: "15s", target: 5 },
          { duration: "10s", target: 120 },
          { duration: "30s", target: 120 },
          { duration: "15s", target: 5 },
          { duration: "10s", target: 0 },
        ],
      }),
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
  return { products: fetchSeedProducts({ inStockOnly: true, limit: 20 }) };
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

  if (!USE_ARRIVAL_RATE) {
    sleep(0.3);
  }
}

export const handleSummary = createSummaryHandler("spike");
