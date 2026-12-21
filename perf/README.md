# Performance Testing (Grafana k6)

Suite pengujian performa berbasis **Grafana k6** untuk menguji ketahanan dan latensi API serta halaman SSR TokoSedia.

## Skenario Tersedia

| Script | Perintah | Tujuan |
| --- | --- | --- |
| `perf/k6/smoke.js` | `bun run perf:smoke` | Verifikasi cepat 1 VU (20 detik) pada health, settings, katalog, dan SSR. |
| `perf/k6/load.js` | `bun run perf:load` | Simulasi beban harian (ramp hingga 50 VU): 75% browsing katalog, 25% read terautentikasi. |
| `perf/k6/stress.js` | `bun run perf:stress` | Mencari *breaking point* server & DB (ramp hingga 150 VU dengan `http.batch`). |
| `perf/k6/spike.js` | `bun run perf:spike` | Simulasi lonjakan mendadak (5 → 120 VU dalam 10 detik, mis. flash sale). |
| `perf/k6/checkout-flow.js` | `bun run perf:flow` | Uji alur keranjang terautentikasi (default read-only; aktifkan mutasi dengan `K6_ENABLE_MUTATION=true`). |

## Cara Menjalankan

Pastikan server aplikasi sudah berjalan terlebih dahulu (disarankan mode production build agar hasil realistis):

```bash
bun run build
bun run start -- -p 4000
```

### 1. Mode CLI (Tercepat)
```bash
bun run perf:smoke
bun run perf:load
```

### 2. Mode Built-in k6 Web Dashboard (Tanpa Docker)
Menjalankan load test sekaligus membuka dashboard real-time di `http://localhost:5665` dan menyimpan laporan HTML ke `perf/reports/latest-report.html`:
```bash
bun run perf:dashboard
```

### 3. Mode Grafana + Prometheus (Visualisasi Lengkap & Historis)
1. Jalankan stack Prometheus + Grafana:
   ```bash
   bun run perf:grafana:up
   ```
2. Buka Grafana di **http://localhost:3001** (login default `admin` / `admin`, dashboard **TokoSedia — k6 Performance Overview** otomatis terbuka).
3. Jalankan test sambil mengirim metrik ke Prometheus:
   ```bash
   bun run perf:load:grafana
   # atau stress test:
   bun run perf:stress:grafana
   ```
4. Hentikan stack setelah selesai:
   ```bash
   bun run perf:grafana:down
   ```

## Variabel Environment Opsional

- `BASE_URL` — URL target server (default: `http://localhost:4000`)
- `K6_CUSTOMER_IDENTIFIER` — email/username customer untuk skenario auth (default: `customer@gmail.com`)
- `K6_CUSTOMER_PASSWORD` — password customer untuk skenario auth (default: `wirawan123`)
- `K6_ENABLE_MUTATION` — set `true` pada `perf:flow` untuk menguji `POST`/`PATCH`/`DELETE /api/cart`
- `K6_DURATION` / `K6_VUS` — override durasi atau jumlah VU pada `smoke.js` dan `checkout-flow.js`

> **Catatan:** Login dilakukan **sekali di tahap `setup()`** lalu cookie `shop_session` dipakai bersama antar VU agar pengujian load tidak langsung terblokir oleh rate limiter `/api/auth/login`.
