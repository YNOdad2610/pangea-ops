-- Pangea Ops: boards (project management) + CRM
-- Run in the Supabase SQL editor, or with `supabase db push`.

create extension if not exists "pgcrypto";

-- ───────────────────────── Team / profiles ─────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  color       text not null default '#6366f1',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Only these email domains may join. Leave empty to allow any invited user.
create table public.allowed_domains (
  domain text primary key
);

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_active
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  palette text[] := array['#6366f1','#ec4899','#f59e0b','#10b981','#0ea5e9','#8b5cf6','#ef4444','#14b8a6'];
  restricted boolean;
begin
  select exists (select 1 from public.allowed_domains) into restricted;
  insert into public.profiles (id, email, full_name, color, is_active)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    palette[1 + floor(random() * array_length(palette, 1))::int],
    (not restricted) or exists (
      select 1 from public.allowed_domains d
      where lower(split_part(new.email, '@', 2)) = lower(d.domain)
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── Boards (Monday-style) ─────────────────────────
create table public.boards (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  icon        text default '📋',
  position    double precision not null default 0,
  created_by  uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);

create table public.board_groups (
  id        uuid primary key default gen_random_uuid(),
  board_id  uuid not null references public.boards(id) on delete cascade,
  name      text not null,
  color     text not null default '#579bfc',
  position  double precision not null default 0,
  collapsed boolean not null default false
);
create index on public.board_groups(board_id);

-- type: text | status | person | date | priority | number | link | checkbox
-- settings (status/priority): {"labels":[{"id":"done","label":"Done","color":"#00c875"}]}
create table public.board_columns (
  id        uuid primary key default gen_random_uuid(),
  board_id  uuid not null references public.boards(id) on delete cascade,
  name      text not null,
  type      text not null check (type in ('text','status','person','date','priority','number','link','checkbox')),
  settings  jsonb not null default '{}'::jsonb,
  position  double precision not null default 0,
  width     int not null default 150
);
create index on public.board_columns(board_id);

-- ───────────────────────── CRM ─────────────────────────
create table public.companies (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  domain     text,
  industry   text,
  size       text,
  notes      text,
  owner_id   uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.contacts (
  id         uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name  text,
  email      text,
  phone      text,
  title      text,
  linkedin   text,
  company_id uuid references public.companies(id) on delete set null,
  owner_id   uuid references public.profiles(id) on delete set null default auth.uid(),
  notes      text,
  created_at timestamptz not null default now()
);
create index on public.contacts(company_id);

create table public.pipeline_stages (
  id       uuid primary key default gen_random_uuid(),
  name     text not null,
  color    text not null default '#579bfc',
  position double precision not null default 0,
  is_won   boolean not null default false,
  is_lost  boolean not null default false
);

create table public.deals (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  company_id     uuid references public.companies(id) on delete set null,
  contact_id     uuid references public.contacts(id) on delete set null,
  stage_id       uuid not null references public.pipeline_stages(id),
  value          numeric(14,2) not null default 0,
  currency       text not null default 'USD',
  expected_close date,
  owner_id       uuid references public.profiles(id) on delete set null default auth.uid(),
  position       double precision not null default 0,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index on public.deals(stage_id);
create index on public.deals(company_id);

-- type: note | call | email | meeting | task
create table public.activities (
  id         uuid primary key default gen_random_uuid(),
  type       text not null default 'note' check (type in ('note','call','email','meeting','task')),
  body       text not null,
  deal_id    uuid references public.deals(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete cascade,
  company_id uuid references public.companies(id) on delete cascade,
  author_id  uuid references public.profiles(id) on delete set null default auth.uid(),
  due_at     timestamptz,
  done       boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.activities(deal_id);
create index on public.activities(contact_id);
create index on public.activities(company_id);

-- ───────────────────────── Items (board rows) ─────────────────────────
-- values: {"<column_id>": <value>} — status/priority: label id, person: [profile ids],
-- date: "YYYY-MM-DD", number: number, checkbox: boolean, text/link: string
create table public.items (
  id         uuid primary key default gen_random_uuid(),
  board_id   uuid not null references public.boards(id) on delete cascade,
  group_id   uuid not null references public.board_groups(id) on delete cascade,
  name       text not null,
  "values"   jsonb not null default '{}'::jsonb,
  position   double precision not null default 0,
  deal_id    uuid references public.deals(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.items(board_id);
create index on public.items(group_id);
create index on public.items(deal_id);

create table public.item_updates (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.items(id) on delete cascade,
  author_id  uuid references public.profiles(id) on delete set null default auth.uid(),
  body       text not null,
  created_at timestamptz not null default now()
);
create index on public.item_updates(item_id);

-- ───────────────────────── updated_at triggers ─────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger items_touch before update on public.items
  for each row execute function public.touch_updated_at();
create trigger deals_touch before update on public.deals
  for each row execute function public.touch_updated_at();

-- ───────────────────────── Row level security ─────────────────────────
-- Internal tool: every active team member can read and write everything.
do $$
declare t text;
begin
  foreach t in array array[
    'boards','board_groups','board_columns','items','item_updates',
    'companies','contacts','pipeline_stages','deals','activities'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "members full access" on public.%I for all to authenticated using (public.is_member()) with check (public.is_member())',
      t
    );
  end loop;
end $$;

alter table public.profiles enable row level security;
create policy "members read profiles" on public.profiles
  for select to authenticated using (public.is_member() or id = auth.uid());
create policy "update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

alter table public.allowed_domains enable row level security;
create policy "members read domains" on public.allowed_domains
  for select to authenticated using (public.is_member());

-- Stop members from re-activating themselves via the update policy.
create or replace function public.protect_profile_flags()
returns trigger language plpgsql as $$
begin
  if auth.uid() = new.id and new.is_active is distinct from old.is_active then
    new.is_active := old.is_active;
  end if;
  return new;
end;
$$;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_flags();

-- ───────────────────────── Realtime ─────────────────────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.items, public.board_groups, public.board_columns, public.item_updates, public.deals;
  end if;
end $$;

-- ───────────────────────── Seed data ─────────────────────────
insert into public.pipeline_stages (name, color, position, is_won, is_lost) values
  ('Lead',          '#c4c4c4', 1, false, false),
  ('Qualified',     '#579bfc', 2, false, false),
  ('Meeting',       '#a25ddc', 3, false, false),
  ('Proposal',      '#fdab3d', 4, false, false),
  ('Negotiation',   '#ff7575', 5, false, false),
  ('Won',           '#00c875', 6, true,  false),
  ('Lost',          '#333333', 7, false, true);

-- ───────────────────────── Privileges ─────────────────────────
-- Newer Supabase projects don't grant table access to API roles by default.
-- Signed-in users get table access; RLS above still decides which rows. anon gets nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
