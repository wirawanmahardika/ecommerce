# Modular Monolith Architecture Rules — TokoSedia

Aturan ini berlaku saat membuat, merefaktor, atau meninjau file di dalam direktori modul.

## Ruang Lingkup
- **Modul Domain & Fitur**: `src/modules/<module>/` (logika backend/domain + komponen UI domain yang dipakai ulang)
- **Routing Shell & Entrypoint HTTP/UI**: `app/` (`app/api/**/route.ts`, `app/**/page.tsx`, `app/**/layout.tsx`)
- **Composition Root / Wiring Lintas Modul**:
  - `src/shared/db/schema.ts` (agregasi tabel Drizzle untuk `drizzle.config.ts`)
  - `src/shared/db/index.ts` (registrasi `defineRelations` RQB v2 dan instance `db`)
- **Boundary Linter**: `eslint.config.mjs` (`no-restricted-imports`)

---

## 1. Strict File Taxonomy (Whitelist Only)

Setiap file di dalam `src/modules/<module>/` **WAJIB** menggunakan konvensi titik TypeScript (`*.role.ts` / `*.role.tsx` atau `role.ts` di root modul) dengan salah satu peran berikut:

- **Entrypoints**: `*.route.*`, `*.middleware.*`, `*.handler.*`, `*.listener.*`, `*.worker.*` (atau `*.job.*`)
- **Validasi & Orkestrasi**: `*.schema.*`, `*.policy.*`, `*.service.*`, `*.domain.*`, `*.mapper.*`
- **Data & Integrasi**: `*.model.*`, `*.repository.*`, `*.cache.*`, `*.client.*`
- **Batas & Konfigurasi**: `*.contract.*`, `*.event.*`, `*.error.*`, `*.config.*`, `index.*`
- **Testing**: `*.test.*`, `*.fixture.*`

> **Catatan Konvensi Project Eksisting:**  
> Di repo ini, `schema.ts` digunakan untuk definisi tabel Drizzle (`*.model.*` dalam taksonomi umum), `validators.ts` untuk skema Zod (`*.schema.*`), `service.ts` untuk orkestrasi, `index.ts` untuk Server/Domain Public API, dan `client.ts` untuk Client UI Public API. Saat **membuat file baru atau merefaktor**, gunakan suffix dari whitelist di atas; jangan menambah suffix baru di luar daftar.

**Aturan Tambahan & Pengecualian:**
- Hanya buat file/suffix jika modul benar-benar membutuhkannya. **Jangan buat boilerplate kosong.**
- **File Generated**: File hasil code generation (`*.gen.*` atau folder `gen/`) dikecualikan dari whitelist peran.
- **Layer UI Presentasi**: Komponen dan halaman UI di folder `pages/` atau `components/` (termasuk `app/**` dan `src/modules/<module>/components/`) dikecualikan dari suffix logic, tetapi **tetap wajib** mematuhi batas ukuran file (`≤ 400` baris) dan aturan import lintas modul.

---

## 2. Forbidden File Names

**DILARANG** membuat file baru dengan nama generik/ambigu (baik sebagai nama utama maupun suffix):

`utils`, `helpers`, `manager`, `processor`, `calculator`, `formatter`, `common`, `misc`, `types`, `constants`

**Pemetaan penggantinya:**
- Tipe / DTO publik → `*.contract.*` / `*.model.*`
- Konfigurasi / opsi konstan → `*.config.*`
- Transformasi / formatting data → `*.mapper.*`
- Aturan bisnis / kalkulasi domain → `*.domain.*` / `*.policy.*`

---

## 3. File Size & Directory Splitting Rule

- Batas maksimum ukuran file adalah **400 baris**.
- Jika sebuah file melebihi **400 baris** (atau menangani terlalu banyak use-case), pecah ke dalam **folder jamak berdasarkan perannya**:
  - `services/`, `handlers/`, `repositories/`, `domains/`, `mappers/`, `policies/`, `schemas/`, `components/`
- File di dalam folder peran tersebut **WAJIB tetap mempertahankan suffix perannya**:
  - Benar: `services/create-order.service.ts`, `services/return-order.service.ts`
  - Salah: `services/create-order.ts`, `services/return-order.ts`

---

## 4. Boundary & Dependency Rules

- **Arah dependensi internal**:
  `route / handler / listener / worker` → `service` → `domain / policy / repository / client / mapper`
- **Import lintas modul** (ditegakkan oleh `eslint.config.mjs`):
  - **Entry point publik**: Dari luar modul (termasuk `app/**` dan modul lain), hanya boleh mengimpor melalui:
    - `@/src/modules/<module>` (`index.ts` — Server/Domain Public API)
    - `@/src/modules/<module>/client` (`client.ts` — Client UI Public API agar kode server-only tidak bocor ke client bundle)
    - `@/src/modules/<module>/*.contract.*` (jika memisahkan kontrak/DTO publik)
  - **Dilarang** mengimpor file internal modul lain secara langsung (kecuali FK target di file schema Drizzle bila diperlukan).
  - Untuk transaksi lintas modul yang atomik di backend, teruskan `tx` melalui fungsi publik modul tujuan di dalam `db.transaction(...)`.
  - Untuk decoupling yang lebih ketat pada modul backend baru/kompleks, gunakan narrow consumer-defined interface + DTO di `*.contract.*` milik modul pemakai dan hubungkan via thin adapter di composition root.
- **Isolasi Repository / Query DB**:
  - File `service` / `repository` hanya boleh melakukan query ke tabel milik modulnya sendiri (**tanpa cross-module SQL JOIN**).
  - Dilarang mengimpor `@/src/shared/db/schema` di luar `src/shared/db/**`.
- **Perluasan Whitelist**:
  - Jika membutuhkan suffix peran baru di luar whitelist pada Bagian 1, **BERHENTI** dan minta persetujuan developer terlebih dahulu sebelum membuat file.
