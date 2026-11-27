-- X Prep · Supabase schema
-- Run this in Supabase → SQL Editor before adding the keys to .env.

create extension if not exists "pgcrypto";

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

alter table public.xp_groups enable row level security;
alter table public.xp_rooms enable row level security;

-- Public group discovery + joining by invite code.
drop policy if exists "xp_groups_read" on public.xp_groups;
create policy "xp_groups_read" on public.xp_groups for select using (true);

drop policy if exists "xp_groups_insert" on public.xp_groups;
create policy "xp_groups_insert" on public.xp_groups for insert with check (true);

drop policy if exists "xp_rooms_read" on public.xp_rooms;
create policy "xp_rooms_read" on public.xp_rooms for select using (true);

drop policy if exists "xp_rooms_insert" on public.xp_rooms;
create policy "xp_rooms_insert" on public.xp_rooms for insert with check (true);

create index if not exists xp_groups_code_idx on public.xp_groups (code);
