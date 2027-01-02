# Internal Sales & Inventory Dashboard (Shopify Sync)

Dashboard penjualan dan inventaris internal berbasis web yang menyinkronkan data produk aktif serta pesanan dari **Shopify Admin REST API** (`bayu-internal-store`) ke **PostgreSQL (Neon)** melalui **Prisma ORM**.

**Live Demo:** [shopify-sales-dashboard-flame.vercel.app](https://shopify-sales-dashboard-flame.vercel.app)

## Fitur Utama
- **Sinkronisasi Data Shopify:** Menarik produk aktif (`status=active`, limit 50) dan pesanan (`status=any`, limit 50) lewat `POST /api/sync`, lalu menyimpannya dengan mekanisme `upsert` Prisma ke Neon PostgreSQL.
- **Ringkasan KPI Real-Time:** Menampilkan Total Pendapatan, Total Pesanan, Total Produk, dan indikator Stok Menipis (`≤ 5`).
- **Tren Pendapatan Harian:** Visualisasi grafik area interaktif berbasis tanggal menggunakan Recharts lengkap dengan tooltip nilai pendapatan.
- **Tabel Inventaris & Pesanan Terbaru:** Memantau daftar produk, harga, indikator warna stok, nomor pesanan, nama pelanggan, nominal transaksi, dan status pembayaran.
- **Keamanan & Penanganan Error:** Koneksi Neon diwajibkan menggunakan `sslmode=verify-full`, response error asli dari Shopify API diteruskan untuk memudahkan debugging, dan fungsi `handleSync` aman terhadap respons kosong maupun non-JSON (HTML error/timeout).

## Tech Stack
- **Frontend:** Next.js `16.5.1` (App Router), React `19.3.1`, TypeScript, Tailwind CSS `4`, Recharts, Lucide React
- **Backend:** Next.js Route Handlers (`GET /api/dashboard`, `POST /api/sync`)
- **Database & ORM:** PostgreSQL (Neon), Prisma `7` (`@prisma/adapter-pg`, `pg`)
- **Integrasi Eksternal:** Shopify Admin REST API (`2026-10`, OAuth `client_credentials` + Protected Customer Data)

## Alur Arsitektur
```text
Shopify Admin REST API (bayu-internal-store)
        │  (active products & orders)
        ▼
POST /api/sync (src/lib/shopify.ts + Prisma upsert)
        │
        ▼
PostgreSQL (Neon — sslmode=verify-full)
        │
        ▼
GET /api/dashboard (agregasi KPI, tren harian, tabel)
        │
        ▼
Frontend Dashboard (src/app/page.tsx)
```

## Prasyarat Integrasi Shopify
Agar endpoint produk dan pesanan berjalan tanpa error HTTP `403`, pastikan aplikasi Shopify telah dikonfigurasi dengan:
1. Scope `read_products` dan `read_orders` aktif pada versi aplikasi yang dirilis.
2. Metode distribusi aplikasi menggunakan **Custom distribution** dan terpasang di toko target.
3. Akses **Protected Customer Data** diaktifkan untuk membaca nama pelanggan dan detail pesanan.

## Setup Lokal
1. **Install dependensi:**
   ```bash
   npm install
   ```
   *(Skrip `postinstall` otomatis menjalankan `prisma generate` untuk membentuk client di `src/generated/prisma`.)*

2. **Buat file `.env` di root proyek:**
   ```env
   DATABASE_URL="postgresql://user:password@host/dbname?sslmode=verify-full"
   SHOPIFY_STORE_DOMAIN="nama-toko.myshopify.com"
   SHOPIFY_CLIENT_ID="your-client-id"
   SHOPIFY_CLIENT_SECRET="your-client-secret"
   SHOPIFY_API_VERSION="2026-10"
   ```
   *(Catatan: `SHOPIFY_API_VERSION` bersifat opsional karena kode memiliki nilai bawaan `'2026-10'`.)*

3. **Generate Prisma Client & jalankan migrasi (jika database masih kosong):**
   ```bash
   npx prisma generate
   npx prisma migrate dev
   ```
   *(Output Prisma Client dikonfigurasi ke `src/generated/prisma` melalui `prisma/schema.prisma` dan `prisma7.config.ts`, serta diabaikan oleh `.gitignore`.)*

4. **Jalankan server development:**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000`, lalu klik tombol **Sync Shopify**.

## Tampilan Dashboard
> Hasil pengujian sinkronisasi terakhir: **18 produk aktif** & **5 pesanan** dengan total pendapatan **Rp 160.000** (`4` produk stok menipis).

![Ringkasan KPI dan Grafik Tren](public/screenshots/dashboard-overview.png)
![Inventaris Produk dan Pesanan Terbaru](public/screenshots/dashboard-tables.png)

## Script yang Tersedia
- `npm run dev` — Menjalankan server development Next.js
- `npm run build` — Menjalankan `prisma generate && next build` (kompatibel untuk Vercel)
- `npm run start` — Menjalankan server produksi hasil build
- `npm run lint` — Pemeriksaan kode menggunakan ESLint

## Deployment (Vercel)
1. Push repositori ini ke GitHub (pastikan `.env` tidak ikut ter-commit).
2. Impor repositori `shopify-sales-dashboard` di dashboard **Vercel**.
3. Tambahkan seluruh variabel dari `.env` ke **Project Settings → Environment Variables** (gunakan `sslmode=verify-full` pada `DATABASE_URL`).
4. Klik **Deploy**. Setelah berstatus **Ready**, buka URL aplikasi dan uji tombol **Sync Shopify**.

## Pengembang
- **Bayu Ramadhon** — [GitHub](https://github.com/bayuramadhon) · [LinkedIn](https://www.linkedin.com/in/bayu-ramadhon-4350841ba)