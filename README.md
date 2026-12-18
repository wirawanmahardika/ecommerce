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
- **Notifikasi In-App & Integrasi Eksternal**: Notifikasi real-time dua arah untuk pelanggan dan admin, dengan dukungan opsional pengiriman email (Resend) dan webhook (mis. WhatsApp/Slack) melalui variabel lingkungan.

---

## Ringkasan Teknologi

- **Runtime**: [Bun](https://bun.sh/) (`>= 1.4`)
- **Framework**: Next.js 16 (App Router) + React 19
- **UI**: Tailwind CSS v4 + DaisyUI v5 + Lucide Icons
- **Database**: PostgreSQL + Drizzle ORM
- **Media Storage**: S3-Compatible Object Storage (RustFS / MinIO / AWS S3)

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
- `NEXT_PUBLIC_APP_URL`: URL publik aplikasi untuk tautan reset password & verifikasi email.
- `RESEND_API_KEY` & `EMAIL_FROM`: Aktifkan pengiriman email transaksional otomatis (tanpa variabel ini, tautan reset/verifikasi tampil di log server & mode pengembangan).
- `NOTIFICATION_WEBHOOK_URL` / `WHATSAPP_WEBHOOK_URL` & `NOTIFICATION_WEBHOOK_SECRET`: Teruskan notifikasi pesanan ke layanan WhatsApp atau otomasi eksternal.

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

## Perintah Penting

| Perintah | Keterangan |
| --- | --- |
| `bun run dev` | Menjalankan server development di port `4000` |
| `bun run build` | Build aplikasi untuk production |
| `bun run start` | Menjalankan hasil build production |
| `bun run db:push --force` | Sinkronisasi skema Drizzle ke PostgreSQL |
| `bun run db:seed` | Mengisi data awal (akun demo, brand, kategori, produk) |
| `bun run lint` | Menjalankan ESLint (termasuk pengecekan batas modul) |
| `bunx tsc --noEmit` | Pengecekan tipe TypeScript |
