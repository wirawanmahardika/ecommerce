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
export function loginCustomerOnce() {
  const payload = JSON.stringify({
    identifier: CUSTOMER_IDENTIFIER,
    password: CUSTOMER_PASSWORD,
  });

  const res = http.post(`${BASE_URL}/api/auth/login`, payload, {
    headers: buildHeaders({ "Content-Type": "application/json" }),
    tags: { name: "POST /api/auth/login (setup)" },
  });

  const ok = check(res, {
    "setup login status 200": (r) => r.status === 200,
  });

  if (!ok) {
    console.warn(
      `[k6 setup] Login customer gagal (status=${res.status}). Skenario auth akan dilewati. ` +
        `Pastikan akun "${CUSTOMER_IDENTIFIER}" tersedia atau set K6_CUSTOMER_IDENTIFIER & K6_CUSTOMER_PASSWORD.`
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
 * Mengambil daftar produk awal di `setup()` untuk dipakai sebagai target
 * halaman detail (`/api/products/:id` dan `/toko/:slug`).
 */
export function fetchSeedProducts() {
  const res = http.get(`${BASE_URL}/api/products?limit=20`, {
    headers: buildHeaders(),
    tags: { name: "GET /api/products (setup)" },
  });

  const body = safeJson(res);
  if (res.status !== 200 || !body || !Array.isArray(body.data)) {
    return [];
  }

  return body.data.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    hasVariants: Array.isArray(p.variants) && p.variants.length > 0,
    firstVariantId:
      Array.isArray(p.variants) && p.variants.length > 0
        ? p.variants[0].id
        : null,
  }));
}

/**
 * Memilih item acak dari array.
 */
export function pickRandom(items) {
  if (!items || items.length === 0) return null;
  return items[Math.floor(Math.random() * items.length)];
}
