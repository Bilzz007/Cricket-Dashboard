-- Family Tree — Slice 1 foundation
-- Run in Supabase SQL editor (or via CLI) after creating the project.
-- Enable Phone auth in Authentication → Providers.

create extension if not exists "pgcrypto";

-- App user profile (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  phone text,
  display_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

-- Family trees
create table if not exists public.trees (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null default 'My Family Tree',
  created_at timestamptz not null default now()
);

create index if not exists trees_owner_id_idx on public.trees (owner_id);

alter table public.trees enable row level security;

-- Slice 1: only owner can access their trees (members/invites come later)
create policy "trees_owner_all"
  on public.trees for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Tree membership (owner row created with the tree; invites later)
create table if not exists public.tree_members (
  tree_id uuid not null references public.trees (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  status text not null default 'active' check (status in ('pending', 'active', 'denied')),
  created_at timestamptz not null default now(),
  primary key (tree_id, user_id)
);

alter table public.tree_members enable row level security;

create policy "tree_members_select_self_or_owner"
  on public.tree_members for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.trees t
      where t.id = tree_id and t.owner_id = auth.uid()
    )
  );

create policy "tree_members_owner_insert"
  on public.tree_members for insert
  with check (
    exists (
      select 1 from public.trees t
      where t.id = tree_id and t.owner_id = auth.uid()
    )
  );

-- People in a tree (you enter these; nothing invented)
create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees (id) on delete cascade,
  full_name text not null,
  gender text not null check (gender in ('male', 'female', 'unknown')),
  status text not null check (status in ('living', 'deceased')),
  notes text,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists people_tree_id_idx on public.people (tree_id);

alter table public.people enable row level security;

create policy "people_owner_all"
  on public.people for all
  using (
    exists (
      select 1 from public.trees t
      where t.id = tree_id and t.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.trees t
      where t.id = tree_id and t.owner_id = auth.uid()
    )
  );

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, phone)
  values (new.id, new.phone)
  on conflict (id) do update set phone = excluded.phone;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
