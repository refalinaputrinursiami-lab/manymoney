<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Catatan proyek Manymoney (tambahan)

- Proyek ini **bukan** Next.js lama: baca `node_modules/next/dist/docs/` sebelum mengubah konvensi. Next 16 memakai `proxy.ts` (bukan `middleware.ts`), `cookies()`/`params`/`searchParams` adalah Promise.
- Supabase: gunakan `lib/supabase/server.ts` (`getClaims()` untuk otorisasi, jangan `getSession()`), `lib/supabase/proxy.ts` untuk refresh sesi + proteksi rute, dan `lib/supabase/queries.ts` untuk fetch data di Server Component. Mutasi hanya lewat `app/actions/*.ts` (zod + cek user + `revalidatePath`).
- Database: semua tabel `public` wajib RLS + `GRANT` eksplisit ke `authenticated` (lihat `supabase/migrations/`). Jangan menambah akses `anon`. FK transaksi/anggaran memakai kolom komposit `(category_id, user_id, jenis)`.
- UI berbahasa Indonesia, format Rupiah dari `lib/format.ts`. Jangan menambah library chart; grafik memakai SVG custom di `components/`.
- Mesin hitung: `rust/manymoney-core/src/lib.rs` dan `lib/rust/fallback.ts` **harus punya logika identik**. Setelah mengubah salah satu, ubah pasangannya, jalankan `cargo test` di `rust/manymoney-core`, lalu `bash rust/build.sh` dan commit `public/wasm/manymoney-core.wasm`. Build Vercel tidak menjalankan cargo.
- Jangan pernah commit `.env.local`, `.tokens.env`, atau token. Jangan menyentuh `/home/kali/projects/harvestan`.
- Verifikasi sebelum selesai: `npm run lint`, `npm run build`, dan `cargo test` (di crate Rust).
