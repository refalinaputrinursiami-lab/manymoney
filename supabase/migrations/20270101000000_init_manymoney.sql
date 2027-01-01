-- ============================================================
-- Manymoney — skema awal
-- Tabel: profiles, categories, transactions, budgets
-- Semua tabel di public: RLS aktif + GRANT eksplisit untuk
-- role authenticated (tabel baru tidak otomatis terekspos ke
-- Data API sejak perubahan Supabase 2026).
-- ============================================================

create schema if not exists private;

-- ============================================================
-- 1. PROFILES
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nama text not null default 'Pengguna' check (char_length(nama) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ============================================================
-- 2. CATEGORIES
-- ============================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nama text not null check (char_length(nama) between 1 and 60),
  jenis text not null check (jenis in ('pemasukan', 'pengeluaran')),
  ikon text not null default '📦' check (char_length(ikon) between 1 and 16),
  warna text not null default '#64748b' check (warna ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, jenis, nama),
  unique (id, user_id, jenis)
);

create index if not exists categories_user_jenis_idx
  on public.categories (user_id, jenis);

alter table public.categories enable row level security;

drop policy if exists "categories_select_own" on public.categories;
create policy "categories_select_own"
  on public.categories for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "categories_insert_own" on public.categories;
create policy "categories_insert_own"
  on public.categories for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "categories_update_own" on public.categories;
create policy "categories_update_own"
  on public.categories for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "categories_delete_own" on public.categories;
create policy "categories_delete_own"
  on public.categories for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================
-- 3. TRANSACTIONS
-- ============================================================
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  jenis text not null check (jenis in ('pemasukan', 'pengeluaran')),
  jumlah numeric(14, 2) not null check (jumlah > 0),
  tanggal date not null default current_date,
  catatan text not null default '' check (char_length(catatan) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Kategori harus milik user yang sama dan jenisnya harus cocok.
  -- NO ACTION (default): kategori yang masih dipakai tidak bisa dihapus,
  -- tapi penghapusan akun (cascade dari auth.users) tetap berjalan.
  constraint transactions_category_fkey foreign key (category_id, user_id, jenis)
    references public.categories (id, user_id, jenis) on update cascade
);

create index if not exists transactions_user_tanggal_idx
  on public.transactions (user_id, tanggal desc);

create index if not exists transactions_user_jenis_tanggal_idx
  on public.transactions (user_id, jenis, tanggal desc);

create index if not exists transactions_category_fkey_idx
  on public.transactions (category_id, user_id, jenis);

alter table public.transactions enable row level security;

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "transactions_insert_own" on public.transactions;
create policy "transactions_insert_own"
  on public.transactions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "transactions_update_own" on public.transactions;
create policy "transactions_update_own"
  on public.transactions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "transactions_delete_own" on public.transactions;
create policy "transactions_delete_own"
  on public.transactions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================
-- 4. BUDGETS
-- ============================================================
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  jenis text not null default 'pengeluaran' check (jenis = 'pengeluaran'),
  periode text not null check (periode in ('bulanan', 'tahunan')),
  tanggal_mulai date not null,
  jumlah numeric(14, 2) not null check (jumlah > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint budgets_category_fkey foreign key (category_id, user_id, jenis)
    references public.categories (id, user_id, jenis) on update cascade,
  constraint budgets_tanggal_mulai_check check (
    (periode = 'bulanan' and extract(day from tanggal_mulai) = 1)
    or (
      periode = 'tahunan'
      and extract(month from tanggal_mulai) = 1
      and extract(day from tanggal_mulai) = 1
    )
  ),
  unique (user_id, category_id, periode, tanggal_mulai)
);

create index if not exists budgets_user_periode_idx
  on public.budgets (user_id, periode, tanggal_mulai);

create index if not exists budgets_category_fkey_idx
  on public.budgets (category_id, user_id, jenis);

alter table public.budgets enable row level security;

drop policy if exists "budgets_select_own" on public.budgets;
create policy "budgets_select_own"
  on public.budgets for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "budgets_insert_own" on public.budgets;
create policy "budgets_insert_own"
  on public.budgets for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "budgets_update_own" on public.budgets;
create policy "budgets_update_own"
  on public.budgets for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "budgets_delete_own" on public.budgets;
create policy "budgets_delete_own"
  on public.budgets for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================
-- 5. FUNGSI TRIGGER (schema private, tidak terekspos Data API)
-- ============================================================

-- updated_at otomatis
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists categories_set_updated_at on public.categories;
create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function private.set_updated_at();

drop trigger if exists transactions_set_updated_at on public.transactions;
create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function private.set_updated_at();

drop trigger if exists budgets_set_updated_at on public.budgets;
create trigger budgets_set_updated_at
  before update on public.budgets
  for each row execute function private.set_updated_at();

-- Seed kategori default untuk user baru
create or replace function private.seed_default_categories(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.categories (user_id, nama, jenis, ikon, warna) values
    (p_user_id, 'Gaji',                 'pemasukan',   '💼', '#16a34a'),
    (p_user_id, 'Bonus',                'pemasukan',   '🎁', '#0ea5e9'),
    (p_user_id, 'Investasi',            'pemasukan',   '📈', '#8b5cf6'),
    (p_user_id, 'Usaha',                'pemasukan',   '🏪', '#f59e0b'),
    (p_user_id, 'Pemasukan Lain',       'pemasukan',   '➕', '#64748b'),
    (p_user_id, 'Makan & Minum',        'pengeluaran', '🍜', '#ef4444'),
    (p_user_id, 'Transportasi',         'pengeluaran', '🚌', '#f97316'),
    (p_user_id, 'Tagihan & Utilitas',   'pengeluaran', '💡', '#eab308'),
    (p_user_id, 'Tempat Tinggal',       'pengeluaran', '🏠', '#14b8a6'),
    (p_user_id, 'Belanja',              'pengeluaran', '🛍️', '#ec4899'),
    (p_user_id, 'Kesehatan',            'pengeluaran', '🏥', '#06b6d4'),
    (p_user_id, 'Pendidikan',           'pengeluaran', '🎓', '#6366f1'),
    (p_user_id, 'Hiburan',              'pengeluaran', '🎮', '#a855f7'),
    (p_user_id, 'Cicilan & Utang',      'pengeluaran', '💳', '#dc2626'),
    (p_user_id, 'Tabungan & Investasi', 'pengeluaran', '🏦', '#059669'),
    (p_user_id, 'Pengeluaran Lain',     'pengeluaran', '📦', '#64748b')
  on conflict (user_id, jenis, nama) do nothing;
$$;

-- Profil + kategori default otomatis saat user baru mendaftar
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nama text;
begin
  v_nama := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'nama'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Pengguna'
  );

  insert into public.profiles (id, nama)
  values (new.id, left(v_nama, 80))
  on conflict (id) do nothing;

  perform private.seed_default_categories(new.id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ============================================================
-- 6. BACKFILL untuk user yang sudah terdaftar sebelum migrasi
-- ============================================================
insert into public.profiles (id, nama)
select
  u.id,
  left(
    coalesce(
      nullif(btrim(u.raw_user_meta_data ->> 'nama'), ''),
      nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
      'Pengguna'
    ),
    80
  )
from auth.users u
on conflict (id) do nothing;

select private.seed_default_categories(u.id)
from auth.users u
where not exists (
  select 1 from public.categories c where c.user_id = u.id
);

-- ============================================================
-- 7. GRANT eksplisit (Data API) — hanya role authenticated
-- ============================================================
revoke all on table public.profiles, public.categories, public.transactions, public.budgets from anon;
revoke all on table public.profiles, public.categories, public.transactions, public.budgets from authenticated;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.transactions to authenticated;
grant select, insert, update, delete on table public.budgets to authenticated;

grant all on table public.profiles, public.categories, public.transactions, public.budgets to service_role;

-- Minta PostgREST memuat ulang cache skema
notify pgrst, 'reload schema';
