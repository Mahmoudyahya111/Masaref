-- Masareef sync schema.
-- Run this in the app's OWN Supabase project. Never in the TELEGANT (A-M) project
-- or the AND-Furniture project.

create table if not exists public.expenses (
  id          uuid primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  amount      numeric(12,2) not null check (amount > 0),
  category    text not null default 'other',
  note        text default '',
  spent_on    date not null,
  source      text not null default 'manual',   -- manual | statement
  receipt_path text,                            -- storage object path
  updated_at  timestamptz not null default now(),
  deleted     boolean not null default false
);
create index if not exists expenses_user_day on public.expenses (user_id, spent_on desc);

create table if not exists public.statements (
  id          uuid primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text,          -- original file name
  title       text,          -- e.g. "November 2026"
  period_from date,
  period_to   date,
  money_in    numeric(12,2) default 0,
  money_out   numeric(12,2) default 0,
  items       jsonb not null default '[]'::jsonb,
  file_path   text,          -- original PDF/photo in storage
  created_at  timestamptz not null default now()
);
create index if not exists statements_user on public.statements (user_id, created_at desc);

alter table public.expenses   enable row level security;
alter table public.statements enable row level security;

drop policy if exists own_expenses on public.expenses;
create policy own_expenses on public.expenses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists own_statements on public.statements;
create policy own_statements on public.statements
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Private buckets: receipts and the original statements he uploads.
insert into storage.buckets (id, name, public) values ('receipts','receipts', false)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('statements','statements', false)
  on conflict (id) do nothing;

drop policy if exists own_files on storage.objects;
create policy own_files on storage.objects
  for all using (bucket_id in ('receipts','statements') and owner = auth.uid())
  with check (bucket_id in ('receipts','statements') and owner = auth.uid());
