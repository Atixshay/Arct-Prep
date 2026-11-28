-- X Prep · Supabase schema
-- Run in Supabase → SQL Editor. Safe to re-run.

create extension if not exists "pgcrypto";

/* ── public discovery tables ───────────────────── */
create table if not exists public.xp_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  code text not null unique,
  goal integer not null default 120 check (goal between 15 and 900),
  owner text not null default 'Aspirant',
  created_at timestamptz not null default now()
);

create table if not exists public.xp_rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  type text not null default 'Silent focus',
  owner text not null default 'Aspirant',
  created_at timestamptz not null default now()
);

/* ── one saved workspace per email account ─────── */
create table if not exists public.xp_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

/* ── privileges ────────────────────────────────── */
-- API roles need table privileges in addition to RLS policies. Without these
-- Postgres answers "permission denied for table xp_groups". Grants must come
-- after the tables exist, otherwise this script stops before xp_state is made.
grant usage on schema public to anon, authenticated;
grant select, insert on public.xp_groups to anon, authenticated;
grant select, insert on public.xp_rooms to anon, authenticated;
grant select, insert, update, delete on public.xp_state to authenticated;
revoke all on public.xp_state from anon;

/* ── row level security ────────────────────────── */
alter table public.xp_groups enable row level security;
alter table public.xp_rooms enable row level security;
alter table public.xp_state enable row level security;

-- Public group discovery + joining by invite code.
drop policy if exists "xp_groups_read" on public.xp_groups;
create policy "xp_groups_read" on public.xp_groups for select using (true);

drop policy if exists "xp_groups_insert" on public.xp_groups;
create policy "xp_groups_insert" on public.xp_groups for insert with check (true);

drop policy if exists "xp_rooms_read" on public.xp_rooms;
create policy "xp_rooms_read" on public.xp_rooms for select using (true);

drop policy if exists "xp_rooms_insert" on public.xp_rooms;
create policy "xp_rooms_insert" on public.xp_rooms for insert with check (true);

-- A signed-in user can only touch their own workspace row.
drop policy if exists "xp_state_read" on public.xp_state;
create policy "xp_state_read" on public.xp_state for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "xp_state_insert" on public.xp_state;
create policy "xp_state_insert" on public.xp_state for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "xp_state_update" on public.xp_state;
create policy "xp_state_update" on public.xp_state for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "xp_state_delete" on public.xp_state;
create policy "xp_state_delete" on public.xp_state for delete to authenticated
  using (auth.uid() = user_id);


notify pgrst, 'reload schema';
