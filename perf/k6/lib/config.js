import http from "k6/http";
import { check } from "k6";

export const BASE_URL = (__ENV.BASE_URL || "http://localhost:4000").replace(
  /\/+$/,
  ""
);

export const CUSTOMER_IDENTIFIER =
  __ENV.K6_CUSTOMER_IDENTIFIER || "customer@gmail.com";
export const CUSTOMER_PASSWORD = __ENV.K6_CUSTOMER_PASSWORD || "wirawan123";

/**
 * Header default agar request terautentikasi lolos pengecekan CSRF
 * (`Origin` & `Sec-Fetch-Site`) di `src/modules/auth/session.ts`.
 */
export function buildHeaders(extra = {}) {
  return {
    Accept: "application/json",
    Origin: BASE_URL,
    "Sec-Fetch-Site": "same-origin",
    ...extra,
  };
}

/**
 * Helper parsing JSON yang aman (tidak melempar exception jika response bukan JSON).
 */
export function safeJson(res) {
  try {
    return res.json();
  } catch {
    return null;
  }
}

/**
 * Login sekali di tahap `setup()` agar tidak terkena rate limit login
 * (20 req/15 menit per IP, 8 req/15 menit per akun) saat VU berjalan paralel.
 */
export function loginCustomerOnce(
  identifier = CUSTOMER_IDENTIFIER,
  password = CUSTOMER_PASSWORD
) {
  const payload = JSON.stringify({ identifier, password });

  const res = http.post(`${BASE_URL}/api/auth/login`, payload, {
    headers: buildHeaders({ "Content-Type": "application/json" }),
    tags: { name: "POST /api/auth/login (setup)" },
  });

  const ok = check(res, {
    "setup login status 200": (r) => r.status === 200,
  });

  if (!ok) {
    console.warn(
      `[k6 setup] Login customer gagal (status=${res.status}) untuk "${identifier}". ` +
        `Pastikan akun tersedia atau set K6_CUSTOMER_IDENTIFIER & K6_CUSTOMER_PASSWORD.`
    );
    return null;
  }

  const cookieValues = res.cookies?.shop_session;
  const sessionToken =
    Array.isArray(cookieValues) && cookieValues.length > 0
      ? cookieValues[0].value
      : null;

  return sessionToken;
}

/**
 * Login pool beberapa akun customer jika `K6_CUSTOMER_ACCOUNTS` diset
 * (format: "email1:pass1,email2:pass2"), atau fallback ke satu akun default.
 */
export function loginCustomerPool() {
  const rawPool = (__ENV.K6_CUSTOMER_ACCOUNTS || "").trim();
  if (!rawPool) {
    const token = loginCustomerOnce();
    return token ? [token] : [];
  }

  const tokens = [];
  const entries = rawPool
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const entry of entries) {
    const sepIdx = entry.indexOf(":");
    if (sepIdx <= 0) continue;
    const id = entry.slice(0, sepIdx).trim();
    const pass = entry.slice(sepIdx + 1).trim();
    const token = loginCustomerOnce(id, pass);
    if (token) tokens.push(token);
  }

  return tokens;
}

/**
 * Mengambil daftar produk awal di `setup()` untuk dipakai sebagai target
 * halaman detail (`/api/products/:slug`, `/toko/:slug`) dan mutasi keranjang.
 *
 * Karena `GET /api/products` hanya mengembalikan `variantCount` (bukan array `variants`),
 * set `includeVariants: true` bila skenario membutuhkan `variantId` yang valid & berstok.
 */
export function fetchSeedProducts(options = {}) {
  const {
    includeVariants = false,
    inStockOnly = true,
    limit = 20,
    minStockForCart = 2,
  } = options;

  const query = `limit=${limit}${inStockOnly ? "&inStock=true" : ""}`;
  const res = http.get(`${BASE_URL}/api/products?${query}`, {
    headers: buildHeaders(),
    tags: { name: "GET /api/products (setup)" },
  });

  const body = safeJson(res);
  if (res.status !== 200 || !body || !Array.isArray(body.data)) {
    return [];
  }

  const baseProducts = body.data.map((p) => {
    const variantCount = Number(p.variantCount || 0);
    const stock = Number(p.stock || 0);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      price: Number(p.price || 0),
      stock,
      variantCount,
      hasVariants: variantCount > 0,
      firstVariantId: null,
      availableStock: variantCount > 0 ? 0 : stock,
      isCartReady: variantCount === 0 && stock >= minStockForCart,
    };
  });

  if (!includeVariants) {
    return baseProducts;
  }

  const productsWithVariants = baseProducts.filter((p) => p.hasVariants);
  if (productsWithVariants.length === 0) {
    return baseProducts;
  }

  const headers = buildHeaders();
  const detailReqs = productsWithVariants.map((p) => [
    "GET",
    `${BASE_URL}/api/products/${p.slug}`,
    null,
    { headers, tags: { name: "GET /api/products/:slug (setup)" } },
  ]);

  const detailResponses = http.batch(detailReqs);
  detailResponses.forEach((detailRes, idx) => {
    const target = productsWithVariants[idx];
    const detailBody = safeJson(detailRes);
    const variants = detailBody?.data?.variants;
    if (detailRes.status !== 200 || !Array.isArray(variants)) {
      return;
    }

    const bestVariant =
      variants.find((v) => Number(v.stock || 0) >= minStockForCart) ||
      variants.find((v) => Number(v.stock || 0) >= 1) ||
      null;

    if (bestVariant) {
      target.firstVariantId = bestVariant.id;
      target.availableStock = Number(bestVariant.stock || 0);
      target.isCartReady = target.availableStock >= minStockForCart;
    }
  });

  return baseProducts;
}

/**
 * Mengambil daftar kategori awal di `setup()` untuk dipakai pada filter katalog.
 */
export function fetchSeedCategories() {
  const res = http.get(`${BASE_URL}/api/categories`, {
    headers: buildHeaders(),
    tags: { name: "GET /api/categories (setup)" },
  });

  const body = safeJson(res);
  if (res.status !== 200 || !body || !Array.isArray(body.data)) {
    return [];
  }

  return body.data.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
  }));
}

/**
 * Memilih item acak dari array.
 */
export function pickRandom(items) {
  if (!items || items.length === 0) return null;
  return items[Math.floor(Math.random() * items.length)];
}

function fmtNum(val, digits = 2) {
  return typeof val === "number" && Number.isFinite(val)
    ? val.toFixed(digits)
    : "-";
}

/**
 * Membuat handler `handleSummary` offline-safe yang menampilkan ringkasan padat
 * di stdout dan opsional mengekspor JSON ke path pada env `K6_SUMMARY_FILE`.
 */
export function createSummaryHandler(testName) {
  return function handleSummary(data) {
    const m = data.metrics || {};
    const reqs = m.http_reqs?.values || {};
    const dur = m.http_req_duration?.values || {};
    const failed = m.http_req_failed?.values || {};
    const checks = m.checks?.values || {};
    const dropped = m.dropped_iterations?.values?.count || 0;

    const failedThresholds = [];
    for (const [metricName, metric] of Object.entries(m)) {
      if (!metric.thresholds) continue;
      for (const [expr, result] of Object.entries(metric.thresholds)) {
        if (!result.ok) {
          failedThresholds.push(`  - ${metricName}: ${expr}`);
        }
      }
    }

    const lines = [
      "",
      `=== TokoSedia k6 Summary (${testName}) ===`,
      `Target       : ${BASE_URL}`,
      `Total Reqs   : ${reqs.count ?? 0} (${fmtNum(reqs.rate)} req/s)`,
      `HTTP Failed  : ${fmtNum((failed.rate ?? 0) * 100)}%`,
      `Checks Pass  : ${fmtNum((checks.rate ?? 0) * 100)}% (${checks.passes ?? 0}/${(checks.passes ?? 0) + (checks.fails ?? 0)})`,
      `Latency (ms) : avg=${fmtNum(dur.avg)} | p50=${fmtNum(dur.med)} | p90=${fmtNum(dur["p(90)"])} | p95=${fmtNum(dur["p(95)"])} | p99=${fmtNum(dur["p(99)"])} | max=${fmtNum(dur.max)}`,
    ];

    if (dropped > 0) {
      lines.push(`Dropped Iter : ${dropped}`);
    }

    if (failedThresholds.length > 0) {
      lines.push("Threshold GAGAL:");
      lines.push(...failedThresholds);
    } else {
      lines.push("Thresholds   : SEMUA LULUS");
    }
    lines.push("");

    const outputs = {
      stdout: `${lines.join("\n")}\n`,
    };

    const summaryFile = (__ENV.K6_SUMMARY_FILE || "").trim();
    if (summaryFile) {
      outputs[summaryFile] = JSON.stringify(
        {
          testName,
          target: BASE_URL,
          timestamp: new Date().toISOString(),
          metrics: data.metrics,
        },
        null,
        2
      );
    }

    return outputs;
  };
}
