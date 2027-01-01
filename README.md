# Manymoney

🔗 **Live:** https://manymoney-xi.vercel.app

Aplikasi web budgeting pribadi untuk mencatat pemasukan & pengeluaran, menyusun anggaran bulanan dan tahunan, serta melihat laporan keuangan otomatis — lengkap dengan grafik, ekspor CSV, dan cetak PDF.

Dibangun dengan **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + Supabase (Auth & Postgres) + Rust → WebAssembly**, dan siap di-deploy ke **Vercel**.

## Fitur

- **Dashboard** — ringkasan pemasukan, pengeluaran, selisih, grafik arus kas 12 bulan, proporsi pengeluaran per kategori, progres anggaran bulan ini, dan 5 transaksi terbaru.
- **Transaksi** — tambah/ubah/hapus pemasukan & pengeluaran, filter jenis/bulan, pencarian catatan & kategori, serta ekspor CSV.
- **Anggaran** — anggaran **bulanan** dan **tahunan** per kategori pengeluaran dengan realisasi otomatis, status aman/hampir penuh/lebih, dan ringkasan total.
- **Laporan** — laporan bulanan & tahunan (arus kas, rincian kategori, tabel 12 bulan, realisasi anggaran), ekspor CSV, dan cetak/PDF (`window.print()`).
- **Kategori** — kelola kategori pemasukan/pengeluaran dengan ikon & warna; kategori default otomatis dibuat untuk pengguna baru.
- **Pengaturan** — ubah nama profil, ubah password, status mesin Rust WASM, dan keluar akun.
- **Auth** — daftar, masuk, lupa password, reset password, verifikasi email, semua via Supabase Auth (cookie SSR, verifikasi JWT dengan `getClaims()`).
- **Mesin Rust** — perhitungan ringkasan & laporan dijalankan di browser oleh modul Rust WebAssembly, dengan fallback TypeScript yang hasilnya identik.

## Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Framework | Next.js 16.3.6 (App Router, `proxy.ts`), React 19, TypeScript |
| Styling | Tailwind CSS v4, font Plus Jakarta Sans |
| Backend | Supabase Postgres + Auth (`@supabase/ssr`) dengan RLS |
| Komputasi | Rust core (`manymoney-core`) dikompilasi ke WebAssembly |
| Hosting | Vercel (region `sin1`) |

## Struktur Folder

```
app/
  (auth)/            halaman login, register, lupa-password, reset-password
  (dashboard)/       dashboard, transaksi, anggaran, laporan, kategori, pengaturan
  actions/           server actions (zod + revalidatePath)
  auth/              route handler callback & confirm Supabase
  page.tsx           landing page
  globals.css        Tailwind v4 + komponen dasar
components/          sidebar, bottom nav, modal, grafik SVG, donut, toast, ikon
lib/
  rust/              loader WASM, ABI, fallback JS, hook hitung
  supabase/          client browser, server, proxy, queries, ensure
  format.ts          format Rupiah, tanggal WIB, input angka, CSV
proxy.ts             refresh sesi Supabase + proteksi rute
rust/manymoney-core/ crate Rust (cdylib) -> public/wasm/manymoney-core.wasm
supabase/migrations/ skema awal: tabel, RLS, trigger, seed, grant
```

## Menjalankan Lokal

Prasyarat: Node.js ≥ 22, npm, Rust + target `wasm32-unknown-unknown` (opsional, untuk build ulang WASM).

```bash
npm install
cp .env.example .env.local   # lalu isi URL & publishable key Supabase
bash rust/build.sh           # build ulang public/wasm/manymoney-core.wasm (opsional)
npm run dev
```

Buka http://localhost:3000.

Perintah lain:

```bash
npm run build    # build produksi
npm run lint     # eslint
npm run wasm     # alias untuk bash rust/build.sh
cd rust/manymoney-core && cargo test   # unit test mesin hitung Rust
```

### Environment Variables

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Keduanya boleh tampil di browser (memang public key). Jangan pernah memakai/menaruh `service_role` key di aplikasi ini.

## Setup Supabase

1. Buat project di [supabase.com](https://supabase.com).
2. Jalankan migrasi `supabase/migrations/20270101000000_init_manymoney.sql`:
   - **SQL Editor** → tempel seluruh isi file → Run, atau
   - CLI: `npx supabase link --project-ref <ref>` lalu `npx supabase db push`.
3. Atur **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (ganti ke domain produksi setelah deploy).
   - Redirect URLs: tambahkan `http://localhost:3000/**` dan `https://<domain-vercel>/**`.
4. Email verifikasi: secara default Supabase mengirim link yang diarahkan ke `emailRedirectTo` (`/auth/callback?next=/dashboard`) dengan parameter `code`. Route `/auth/callback` menukar `code` menjadi sesi. Kalau kamu mengubah template email menjadi `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard`, route `/auth/confirm` juga sudah menanganinya.
5. Untuk pengujian cepat, kamu bisa menonaktifkan **Confirm email** di Authentication → Providers → Email; aplikasi tetap menangani kedua mode.

Migrasi membuat:

- `public.profiles`, `public.categories`, `public.transactions`, `public.budgets`
- RLS aktif di semua tabel + policy `(select auth.uid()) = user_id/id`
- GRANT eksplisit hanya untuk role `authenticated` (dan `service_role`) — sesuai aturan Data API Supabase 2026
- FK komposit `(category_id, user_id, jenis)` → `categories(id, user_id, jenis)` supaya kategori harus milik user dan jenisnya cocok
- Trigger `on_auth_user_created` → membuat profil + 16 kategori default untuk pengguna baru, plus backfill untuk pengguna lama
- Trigger `updated_at` dan `notify pgrst, 'reload schema'`

## Deploy ke Vercel

1. Import repo GitHub ini di [vercel.com/new](https://vercel.com/new).
2. Tambahkan environment variables `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` untuk Production, Preview, dan Development.
3. Region sudah diatur ke `sin1` lewat `vercel.json`.
4. Setelah deploy, salin domain produksi ke Supabase **Site URL** & **Redirect URLs**, lalu isi juga di environment variable Vercel bila perlu.
5. `public/wasm/manymoney-core.wasm` ikut ter-commit sehingga deploy tidak membutuhkan Rust toolchain. Untuk build ulang WASM secara lokal: `bash rust/build.sh`.

## Mesin Rust WebAssembly

Crate `rust/manymoney-core` dikompilasi ke `cdylib` WASM dengan ABI sederhana:

- `mm_alloc(size) -> ptr`, `mm_dealloc(ptr, size)`
- `mm_call(op, ptr, len) -> u64` (pointer output di 32 bit atas, panjang di 32 bit bawah; JSON in/out)

Operasi:

| op | Nama | Fungsi |
| --- | --- | --- |
| 1 | `RINGKASAN` | total bulan terpilih, 12 bulan dalam setahun, per kategori bulan terpilih, realisasi anggaran bulanan |
| 2 | `LAPORAN_TAHUNAN` | total setahun, rata-rata pengeluaran bulanan, 12 bulan, per kategori setahun |
| 99 | `PING` | cek kesehatan modul |

Di browser, `lib/rust/client-wasm.ts` memuat `/wasm/manymoney-core.wasm`. Selama belum termuat atau gagal, `lib/rust/fallback.ts` menghitung dengan logika yang sama persis (dibulatkan 2 desimal, aturan sama dengan Rust). Badge di UI menunjukkan mesin mana yang sedang dipakai (`Rust WASM` / `JS fallback`).

## Keamanan

- Semua tabel memakai Row Level Security; tiap pengguna hanya bisa mengakses barisnya sendiri.
- Otorisasi server memakai `supabase.auth.getClaims()` (verifikasi JWT), bukan `getSession()`.
- Server action memvalidasi input dengan zod dan selalu memfilter `.eq("user_id", userId)`.
- Proxy memperbarui sesi dan mengarahkan pengunjung tanpa sesi dari rute dashboard ke `/login`.
- `.env.local` dan file token tidak di-commit (lihat `.gitignore`).
