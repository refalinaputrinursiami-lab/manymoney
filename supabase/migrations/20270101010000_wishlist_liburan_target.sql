-- ============================================================
-- Manymoney — Wishlist barang, rencana liburan, dan target tabungan
-- Semua tabel di public: RLS aktif + GRANT eksplisit untuk
-- role authenticated (tidak ada akses anon).
-- ============================================================

-- ============================================================
-- 1. WISHLIST BARANG
-- ============================================================
create table if not exists public.wishlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nama text not null check (char_length(nama) between 1 and 100),
  foto_url text not null default '' check (char_length(foto_url) <= 1000),
  estimasi_harga numeric(14, 2) not null check (estimasi_harga > 0),
  link_produk text not null default '' check (char_length(link_produk) <= 500),
  prioritas text not null default 'sedang'
    check (prioritas in ('rendah', 'sedang', 'tinggi')),
  target_tanggal date,
  dana_terkumpul numeric(14, 2) not null default 0 check (dana_terkumpul >= 0),
  catatan text not null default '' check (char_length(catatan) <= 500),
  status text not null default 'wishlist'
    check (status in ('wishlist', 'menabung', 'siap_dibeli', 'sudah_dibeli')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists wishlist_user_status_idx
  on public.wishlist (user_id, status);

alter table public.wishlist enable row level security;

drop policy if exists "wishlist_select_own" on public.wishlist;
create policy "wishlist_select_own"
  on public.wishlist for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "wishlist_insert_own" on public.wishlist;
create policy "wishlist_insert_own"
  on public.wishlist for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "wishlist_update_own" on public.wishlist;
create policy "wishlist_update_own"
  on public.wishlist for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "wishlist_delete_own" on public.wishlist;
create policy "wishlist_delete_own"
  on public.wishlist for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists wishlist_set_updated_at on public.wishlist;
create trigger wishlist_set_updated_at
  before update on public.wishlist
  for each row execute function private.set_updated_at();

-- ============================================================
-- 2. RENCANA LIBURAN
-- ============================================================
create table if not exists public.vacation_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nama text not null check (char_length(nama) between 1 and 100),
  destinasi text not null default '' check (char_length(destinasi) <= 120),
  estimasi_biaya numeric(14, 2) not null check (estimasi_biaya > 0),
  dana_terkumpul numeric(14, 2) not null default 0 check (dana_terkumpul >= 0),
  target_tanggal date,
  status text not null default 'rencana'
    check (status in ('rencana', 'menabung', 'siap', 'selesai')),
  catatan text not null default '' check (char_length(catatan) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vacation_plans_user_status_idx
  on public.vacation_plans (user_id, status);

alter table public.vacation_plans enable row level security;

drop policy if exists "vacation_plans_select_own" on public.vacation_plans;
create policy "vacation_plans_select_own"
  on public.vacation_plans for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "vacation_plans_insert_own" on public.vacation_plans;
create policy "vacation_plans_insert_own"
  on public.vacation_plans for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "vacation_plans_update_own" on public.vacation_plans;
create policy "vacation_plans_update_own"
  on public.vacation_plans for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "vacation_plans_delete_own" on public.vacation_plans;
create policy "vacation_plans_delete_own"
  on public.vacation_plans for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists vacation_plans_set_updated_at on public.vacation_plans;
create trigger vacation_plans_set_updated_at
  before update on public.vacation_plans
  for each row execute function private.set_updated_at();

-- ============================================================
-- 3. TARGET TABUNGAN (GOALS)
-- ============================================================
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nama text not null check (char_length(nama) between 1 and 100),
  target_nominal numeric(14, 2) not null check (target_nominal > 0),
  terkumpul numeric(14, 2) not null default 0 check (terkumpul >= 0),
  target_tanggal date,
  ikon text not null default '🎯' check (char_length(ikon) between 1 and 16),
  warna text not null default '#0d9488' check (warna ~ '^#[0-9a-fA-F]{6}$'),
  catatan text not null default '' check (char_length(catatan) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists savings_goals_user_idx
  on public.savings_goals (user_id);

alter table public.savings_goals enable row level security;

drop policy if exists "savings_goals_select_own" on public.savings_goals;
create policy "savings_goals_select_own"
  on public.savings_goals for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "savings_goals_insert_own" on public.savings_goals;
create policy "savings_goals_insert_own"
  on public.savings_goals for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "savings_goals_update_own" on public.savings_goals;
create policy "savings_goals_update_own"
  on public.savings_goals for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "savings_goals_delete_own" on public.savings_goals;
create policy "savings_goals_delete_own"
  on public.savings_goals for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop trigger if exists savings_goals_set_updated_at on public.savings_goals;
create trigger savings_goals_set_updated_at
  before update on public.savings_goals
  for each row execute function private.set_updated_at();

-- ============================================================
-- 4. GRANT eksplisit Data API — hanya role authenticated
-- ============================================================
revoke all on table public.wishlist, public.vacation_plans, public.savings_goals from anon;
revoke all on table public.wishlist, public.vacation_plans, public.savings_goals from authenticated;

grant select, insert, update, delete on table public.wishlist to authenticated;
grant select, insert, update, delete on table public.vacation_plans to authenticated;
grant select, insert, update, delete on table public.savings_goals to authenticated;

grant all on table public.wishlist, public.vacation_plans, public.savings_goals to service_role;

-- ============================================================
-- 5. STORAGE: foto barang wishlist (bucket publik, tulis milik sendiri)
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wishlist',
  'wishlist',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "wishlist_foto_select_own" on storage.objects;
create policy "wishlist_foto_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'wishlist'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "wishlist_foto_insert_own" on storage.objects;
create policy "wishlist_foto_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'wishlist'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "wishlist_foto_update_own" on storage.objects;
create policy "wishlist_foto_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'wishlist'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'wishlist'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "wishlist_foto_delete_own" on storage.objects;
create policy "wishlist_foto_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'wishlist'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

notify pgrst, 'reload schema';
