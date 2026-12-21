# TokoSedia — Platform E-Commerce Single-Merchant

**TokoSedia** adalah aplikasi toko online (*single-merchant e-commerce*) end-to-end yang dirancang untuk mendukung operasional bisnis ritel modern secara utuh — mulai dari penemuan produk, transaksi yang aman terhadap stok & promo, verifikasi pembayaran, pemenuhan pengiriman, layanan purnajual (retur & refund), hingga pelaporan pendapatan bersih.

> **Catatan untuk Developer & AI Agent:** Dokumen ini berfokus pada gambaran produk, alur bisnis, dan cara menjalankan aplikasi. Untuk detail arsitektur teknis (*Modular Monolith*), batas modul, konvensi kode, dan aturan transaksi database, lihat [AGENTS.md](./AGENTS.md).

---

## Ringkasan Nilai Bisnis

TokoSedia menyatukan dua sisi operasional dalam satu platform:

1. **Storefront Pelanggan** — Pengalaman belanja yang ringkas, transparan, dan mandiri (katalog bervarian, wishlist, checkout selektif, pelacakan pesanan, hingga pengajuan retur dan cetak invoice).
2. **Backoffice Admin** — Pusat kendali operasional harian untuk mengelola katalog, promo, validasi pembayaran, pengiriman (label & resi), penyelesaian komplain/retur, kebijakan toko, dan pemantauan pendapatan bersih.

---

## Alur Bisnis Utama

### 1. Pengalaman Belanja Pelanggan
- **Eksplorasi Katalog & Varian**: Pencarian produk, filter kategori/brand/harga/ketersediaan stok, galeri multi-gambar, serta pemilihan varian (ukuran/warna) lengkap dengan SKU, harga, stok, dan berat per varian.
- **Wishlist & Keranjang Fleksibel**: Simpan produk favorit ke wishlist untuk dibeli nanti. Saat checkout di keranjang, pembeli dapat memilih sebagian item (*selective checkout*), menggunakan **Beli Sekarang** tanpa mengosongkan item keranjang lain, serta menulis catatan pesanan untuk penjual.
- **Buku Alamat & Ongkir Otomatis**: Penyimpanan banyak alamat pengiriman (provinsi, kota, kecamatan, patokan, tautan Google Maps). Ongkos kirim dihitung otomatis berdasarkan zona wilayah Indonesia, total berat paket, pilihan layanan (`Hemat`, `Reguler`, `Express`), serta promo gratis ongkir sesuai minimum belanja toko.
- **Voucher & Promo Terkendali**: Penerapan kode promo persentase (dengan batas maksimal potongan) maupun nominal tetap, syarat minimum belanja, masa berlaku, kuota global, dan **batas pemakaian per akun** agar promo tidak disalahgunakan.
- **Manajemen Akun Lengkap**: Registrasi, edit profil & foto avatar, ubah password, pemulihan akun via **Lupa / Reset Password**, dan **Verifikasi Email**.

### 2. Pembayaran & Siklus Pesanan
TokoSedia mendukung tiga metode pembayaran yang umum di pasar Indonesia: **COD (Bayar di Tempat)**, **Transfer Bank**, dan **QRIS**.

```text
pending ──▶ processing ──▶ shipped ──▶ delivered ──▶ completed
   │            │
   └──▶ cancelled (batal mandiri / admin / kedaluwarsa otomatis)
```

- **Kontrol Pembayaran Ketat**: Pesanan Transfer Bank & QRIS tidak dapat diproses sebelum bukti pembayaran divalidasi **Lunas** oleh admin. Jika bukti ditolak, pembeli menerima alasan penolakan dan batas waktu baru untuk unggah ulang. Untuk COD, status pembayaran otomatis tercatat lunas saat pesanan selesai.
- **Perlindungan Stok & Kuota Otomatis**: Stok produk/varian dan kuota voucher dikunci saat pesanan dibuat, dan otomatis dipulihkan jika pesanan dibatalkan atau melewati batas waktu pembayaran (*auto-expire*).
- **Pembatalan Mandiri & Auto-Complete**: Pembeli dapat membatalkan sendiri pesanan `pending` yang belum dibayar/belum diproses. Sebaliknya, pesanan berstatus `delivered` akan otomatis selesai (*auto-complete*) setelah melewati masa tunggu konfirmasi (dapat diatur admin) selama tidak ada pengajuan retur aktif.
- **Audit Trail & Invoice**: Setiap perubahan status, validasi pembayaran, hingga proses retur tercatat rapi di timeline pesanan. Pembeli maupun admin dapat mencetak **Invoice / Nota Pesanan** langsung dari halaman pesanan.

### 3. Layanan Purnajual (Retur, Refund & Ulasan)
- **Retur & Refund Terstruktur**: Pembeli dapat mengajukan **Retur Barang & Refund** atau **Refund Dana Saja** dalam batas waktu retur yang ditetapkan toko, termasuk memilih **item & jumlah parsial** (diskon voucher dihitung proporsional), melampirkan foto bukti, dan mencantumkan rekening/e-wallet tujuan refund.
- **Pelacakan Pengembalian & Pemulihan Stok**: Setelah pengajuan disetujui admin, pembeli dapat menginput kurir dan nomor resi pengiriman balik. Saat refund ditandai selesai, admin dapat menyesuaikan nominal final serta memilih untuk **mengembalikan stok barang ke inventori** jika barang masih layak jual.
- **Ulasan Pembeli Terverifikasi**: Ulasan dan rating bintang hanya dapat diberikan untuk produk pada pesanan yang benar-benar telah selesai (`completed`), dan langsung memperbarui rata-rata rating produk.

### 4. Operasional & Analitik Admin
- **Manajemen Katalog Aman**: Produk yang sudah pernah dibeli terlindungi dari penghapusan dan dapat **diarsipkan (`Nonaktif`)** agar hilang dari etalase tanpa merusak riwayat pesanan. Perubahan varian dilakukan tanpa memutus keranjang atau pesanan lama.
- **Pemenuhan Pengiriman**: Input kurir & nomor resi, serta cetak **Label Pengiriman** siap tempel (dilengkapi informasi pengirim/penerima, daftar isi paket & SKU, serta penanda tegas **COD — Tagih Tunai** vs **Non-COD**).
- **Arsip Pesanan & Pelaporan Keuangan**: Pesanan tidak dihapus permanen melainkan diarsipkan demi menjaga integritas pembukuan. Dashboard menampilkan **Pendapatan Bersih** (mengecualikan pesanan batal dan mengurangi nilai refund), tren 7 hari, peringatan pesanan tertunda, retur aktif, serta stok menipis. Laporan pesanan juga dapat diekspor ke **CSV** lengkap dengan rincian keuangan.
- **Pengaturan Toko Terpusat**: Admin dapat mengubah identitas toko, banner beranda, rekening bank & QRIS, tarif ongkir per zona, batas waktu bayar, hari *auto-complete*, dan batas hari pengajuan retur tanpa menyentuh kode.
- **Notifikasi In-App & Integrasi Eksternal**: Notifikasi real-time dua arah untuk pelanggan dan admin, **integrasi WhatsApp bawaan** (`/admin/whatsapp` berbasis Baileys), email transaksional otomatis (Gmail SMTP / Resend), serta dukungan opsional webhook eksternal.
- **Keandalan & Operasional Produksi**: Dilengkapi *rate limiting*, *audit log*, kompresi/pemrosesan gambar otomatis (`sharp`), endpoint health check (`GET /api/health`), serta endpoint maintenance terjadwal (`POST /api/cron/maintenance`).

---

## Ringkasan Teknologi

- **Runtime**: [Bun](https://bun.sh/) (`>= 1.4`)
- **Framework**: Next.js 16 (App Router) + React 19
- **UI**: Tailwind CSS v4 + DaisyUI v5 + Lucide Icons
- **Database**: PostgreSQL + Drizzle ORM
- **Media Storage & Processing**: S3-Compatible Object Storage (RustFS / MinIO / AWS S3) + Sharp
- **Integrasi & Notifikasi**: Baileys (WhatsApp), Nodemailer (SMTP) / Resend API
- **Testing & Performance**: `bun test` (unit & integration) + Grafana k6 (+ optional Prometheus & Grafana stack)

---

## Quick Start (Menjalankan Secara Lokal)

### 1. Prasyarat
- [Bun](https://bun.sh/) (`>= 1.4`)
- PostgreSQL aktif
- Layanan S3-compatible object storage (mis. RustFS, MinIO, atau AWS S3)

### 2. Instalasi & Konfigurasi Environment
```bash
bun install
cp .env.example .env
```

Sesuaikan nilai pada `.env` (referensi lengkap di [.env.example](./.env.example)):

```env
DATABASE_URL=postgres://user:password@localhost:5432/tokosedia
PORT=4000

S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_BUCKET=tokosedia
S3_ACCESS_KEY_ID=your-access-key-id
S3_SECRET_ACCESS_KEY=your-secret-access-key
```

**Variabel opsional (untuk produksi):**
- `APP_URL`: URL publik aplikasi (`https://...` di production) untuk tautan reset password & verifikasi email (`NEXT_PUBLIC_APP_URL` tetap didukung untuk kompatibilitas mundur).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, & `EMAIL_FROM`: Aktifkan pengiriman email transaksional via Gmail SMTP (gunakan App Password Google).
- `RESEND_API_KEY`: Alternatif pengiriman email via Resend API (dipakai jika `SMTP_USER`/`SMTP_PASS` kosong).
- `S3_PUBLIC_URL` & `S3_USE_PRESIGNED_REDIRECT`: Opsional untuk CDN/base URL publik aset non-privat atau redirect *presigned URL* pada `/api/files/[...key]`.
- `CRON_SECRET`: Token rahasia (min. 32 karakter) untuk mengamankan endpoint cron job `POST /api/cron/maintenance`.
- `NOTIFICATION_WEBHOOK_URL` / `WHATSAPP_WEBHOOK_URL` & `NOTIFICATION_WEBHOOK_SECRET`: Opsional untuk meneruskan notifikasi pesanan ke layanan otomasi/webhook eksternal.

### 3. Sinkronisasi Database & Data Awal
```bash
bun run db:push --force
bun run db:seed
```

### 4. Jalankan Aplikasi
```bash
bun run dev
```

Aplikasi dapat diakses di [http://localhost:4000](http://localhost:4000).

---

## Akun Demo (Hasil Seed)

| Peran | Halaman Masuk | Username | Email | Password |
| --- | --- | --- | --- | --- |
| **Admin** | `/admin-login` | `admin` | `wirawan@gmail.com` | `wirawan123` |
| **Pelanggan** | `/login` | `customer` | `customer@gmail.com` | `wirawan123` |

---

## Testing & Performance Testing (k6)

### Unit & Integration Tests
```bash
bun run test              # Menjalankan seluruh test (unit + integration)
bun run test:unit         # Hanya unit test (tests/unit)
bun run test:integration  # Hanya integration test (tests/integration)
```

### Load & Performance Testing (Grafana k6)
Pastikan server aplikasi sudah berjalan (disarankan *production build*):

```bash
bun run build
bun run start -- -p 4000
```

Kemudian jalankan skenario k6 yang tersedia:

```bash
bun run perf:smoke           # Verifikasi cepat 1 VU (20 detik)
bun run perf:load            # Simulasi beban harian (hingga 50 VU)
bun run perf:stress          # Mencari breaking point (hingga 150 VU)
bun run perf:spike           # Simulasi lonjakan mendadak (flash sale)
bun run perf:flow            # Uji alur keranjang terautentikasi
bun run perf:dashboard       # Load test + built-in k6 Web Dashboard & ekspor HTML
```

Untuk visualisasi metrik lengkap & historis dengan **Prometheus + Grafana**:

```bash
bun run perf:grafana:up      # Jalankan stack Prometheus + Grafana (http://localhost:3001)
bun run perf:load:grafana    # Jalankan load test & kirim metrik ke Prometheus
bun run perf:stress:grafana  # Jalankan stress test & kirim metrik ke Prometheus
bun run perf:grafana:down    # Hentikan stack Prometheus + Grafana
```

Detail skenario, variabel environment k6 (`BASE_URL`, `K6_ENABLE_MUTATION`, dll.), dan catatan rate limiter dapat dilihat di [perf/README.md](./perf/README.md).

---

## Perintah Penting

| Perintah | Keterangan |
| --- | --- |
| `bun run dev` | Menjalankan server development di port `4000` |
| `bun run build` | Build aplikasi untuk production |
| `bun run start` | Menjalankan hasil build production |
| `bun run db:push --force` | Sinkronisasi skema Drizzle ke PostgreSQL |
| `bun run db:seed` | Mengisi data awal (akun demo, brand, kategori, produk) |
| `bun run test` | Menjalankan seluruh unit & integration test |
| `bun run test:unit` | Menjalankan unit test saja |
| `bun run test:integration` | Menjalankan integration test saja |
| `bun run perf:smoke` | Menjalankan smoke test k6 (1 VU) |
| `bun run perf:load` | Menjalankan load test k6 (hingga 50 VU) |
| `bun run perf:stress` | Menjalankan stress test k6 (hingga 150 VU) |
| `bun run perf:spike` | Menjalankan spike test k6 |
| `bun run perf:flow` | Menjalankan uji alur keranjang k6 |
| `bun run perf:dashboard` | Menjalankan load test k6 dengan Web Dashboard & laporan HTML |
| `bun run perf:grafana:up` | Menyalakan stack Prometheus + Grafana untuk k6 |
| `bun run perf:grafana:down` | Mematikan stack Prometheus + Grafana |
| `bun run lint` | Menjalankan ESLint (termasuk pengecekan batas modul) |
| `bunx tsc --noEmit` | Pengecekan tipe TypeScript |
