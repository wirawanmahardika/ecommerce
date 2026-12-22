# Performance Testing (Grafana k6)

Suite pengujian performa berbasis **Grafana k6** untuk menguji ketahanan, stabilitas, dan latensi API serta halaman SSR TokoSedia.

## Skenario Tersedia

| Script | Perintah CLI | Perintah Grafana | Tujuan |
| --- | --- | --- | --- |
| `perf/k6/smoke.js` | `bun run perf:smoke` | `bun run perf:smoke:grafana` | Verifikasi cepat 1 VU (20 detik) pada health, settings, katalog, dan SSR (`/`, `/toko`, `/toko/:slug`). |
| `perf/k6/load.js` | `bun run perf:load` | `bun run perf:load:grafana` | Simulasi beban harian (ramp hingga 50 VU): 75% browsing katalog (filter harga/kategori, pagination, search, SSR detail), 25% read terautentikasi. |
| `perf/k6/stress.js` | `bun run perf:stress` | `bun run perf:stress:grafana` | Mencari *breaking point* server & DB (ramp hingga 150 VU dengan `http.batch`). |
| `perf/k6/spike.js` | `bun run perf:spike` | `bun run perf:spike:grafana` | Simulasi lonjakan mendadak (5 → 120 VU dalam 10 detik, mis. flash sale). |
| `perf/k6/soak.js` | `bun run perf:soak` | `bun run perf:soak:grafana` | Uji ketahanan jangka panjang (default 25 VU selama 15 menit) untuk mendeteksi *memory leak* dan kebocoran koneksi DB. |
| `perf/k6/checkout-flow.js` | `bun run perf:flow` | `bun run perf:flow:grafana` | Uji alur keranjang terautentikasi (default read-only; aktifkan mutasi `POST`/`PATCH`/`DELETE /api/cart` dengan `K6_ENABLE_MUTATION=true`, dilengkapi cleanup otomatis di `teardown()`). |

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

Untuk menghindari *coordinated omission* (menjaga target RPS konstan meski server melambat) pada `load.js` dan `spike.js`:
```bash
K6_EXECUTOR=arrival-rate bun run perf:load
```

Untuk mengekspor ringkasan JSON ke `perf/reports/`:
```bash
mkdir -p perf/reports
K6_SUMMARY_FILE=perf/reports/load-summary.json bun run perf:load
```

### 2. Mode Built-in k6 Web Dashboard (Tanpa Docker)
Menjalankan load test sekaligus membuka dashboard real-time di `http://localhost:5665` dan menyimpan laporan HTML ke `perf/reports/latest-report.html`:
```bash
bun run perf:dashboard
```

### 3. Mode Grafana + Prometheus (Visualisasi Lengkap & Historis)
1. Jalankan stack Prometheus + Grafana (port terikat ke `127.0.0.1` dengan persistent volume & retensi 30 hari):
   ```bash
   bun run perf:grafana:up
   ```
   *(Opsional)* Sertakan `postgres-exporter` untuk memantau koneksi & query PostgreSQL selama stress/soak test:
   ```bash
   POSTGRES_EXPORTER_DSN="postgresql://user:pass@host.docker.internal:5432/tokosedia?sslmode=disable" \
     docker compose -f perf/docker-compose.yml --profile db up -d
   ```
2. Buka Grafana di **http://localhost:3001** (login default `admin` / `admin`, dashboard **TokoSedia — k6 Performance Overview** otomatis terbuka dengan filter `Test Type` & `Endpoint` serta persentil native histogram).
3. Jalankan test sambil mengirim metrik native histogram ke Prometheus:
   ```bash
   bun run perf:load:grafana
   # atau stress / spike / soak / flow:
   bun run perf:stress:grafana
   ```
4. Hentikan stack setelah selesai (data historis tetap tersimpan di Docker volume):
   ```bash
   bun run perf:grafana:down
   ```

## Variabel Environment Opsional

- `BASE_URL` — URL target server (default: `http://localhost:4000`)
- `K6_CUSTOMER_IDENTIFIER` / `K6_CUSTOMER_PASSWORD` — akun customer seed untuk skenario auth (default mengikuti `src/shared/db/seed.ts`)
- `K6_CUSTOMER_ACCOUNTS` — pool multi-akun customer terpisah koma, mis. `user1@example.com:pass1,user2@example.com:pass2`
- `K6_ENABLE_MUTATION` — set `true` pada `perf:flow` untuk menguji `POST`/`PATCH`/`DELETE /api/cart` (otomatis memilih produk/varian berstok `>= 2` dan mencegah race condition antar VU)
- `K6_EXECUTOR` — set `arrival-rate` pada `load.js` atau `spike.js` untuk mode `ramping-arrival-rate` (target RPS konstan)
- `K6_DURATION` / `K6_VUS` — override durasi atau jumlah VU pada `smoke.js`, `soak.js`, dan `checkout-flow.js`
- `K6_SUMMARY_FILE` — path file JSON untuk menyimpan ringkasan hasil uji (mis. `perf/reports/load-summary.json`)

> **Catatan:** Login dilakukan **sekali per akun di tahap `setup()`** lalu cookie `shop_session` dipakai oleh VU agar pengujian load tidak langsung terblokir oleh rate limiter `/api/auth/login`.
