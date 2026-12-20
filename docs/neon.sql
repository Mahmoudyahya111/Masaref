-- Masareef sync schema for plain Postgres (Neon free plan).
-- Own database only. Never run this against the store databases.

create table if not exists app_user (
  id           uuid primary key default gen_random_uuid(),
  handle       text unique not null,          -- e.g. 'mahmoud'
  pass_hash    text not null,                 -- scrypt hash, set once from the app
  created_at   timestamptz not null default now()
);

create table if not exists category (
  id           text primary key,              -- 'food', 'coffee', 'c1...' for custom
  user_id      uuid not null references app_user(id) on delete cascade,
  name_en      text not null,
  name_ar      text not null,
  emoji        text,
  colour       text,
  archived     boolean not null default false,
  updated_at   timestamptz not null default now()
);
create index if not exists category_user on category (user_id);

create table if not exists entry (
  id           uuid primary key,              -- generated on the phone
  user_id      uuid not null references app_user(id) on delete cascade,
  amount       numeric(12,2) not null check (amount > 0),
  category_id  text not null,
  note         text not null default '',
  spent_on     date not null,
  source       text not null default 'manual',   -- manual | statement
  receipt_id   uuid,
  updated_at   timestamptz not null default now(),
  deleted      boolean not null default false
);
create index if not exists entry_user_day on entry (user_id, spent_on desc);
create index if not exists entry_updated on entry (user_id, updated_at);

create table if not exists receipt (
  id           uuid primary key,
  user_id      uuid not null references app_user(id) on delete cascade,
  mime         text not null,
  bytes        bytea not null,                -- compressed JPEG, a few hundred KB at most
  updated_at   timestamptz not null default now(),
  deleted      boolean not null default false
);
create index if not exists receipt_user on receipt (user_id);

create table if not exists statement_import (
  id           uuid primary key,
  user_id      uuid not null references app_user(id) on delete cascade,
  name         text,                          -- original file name
  title        text,                          -- e.g. 'November 2026'
  period_from  date,
  period_to    date,
  money_in     numeric(12,2) default 0,
  money_out    numeric(12,2) default 0,
  items        jsonb not null default '[]'::jsonb,
  file_mime    text,
  file_bytes   bytea,
  created_at   timestamptz not null default now(),
  deleted      boolean not null default false
);
create index if not exists statement_user on statement_import (user_id, created_at desc);

-- Every synced write is made by the app under a restricted role, and every row is
-- owned by the single app user. The app never trusts user_id from the client:
-- it sets it from the authenticated session on the server side of the connection.
alter table entry            enable row level security;
alter table receipt          enable row level security;
alter table category         enable row level security;
alter table statement_import enable row level security;

do $$
declare t text;
begin
  foreach t in array array['entry','receipt','category','statement_import'] loop
    execute format('drop policy if exists own_rows on %I', t);
    execute format($f$
      create policy own_rows on %I
        using (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
        with check (user_id = nullif(current_setting('app.user_id', true), '')::uuid)
    $f$, t);
  end loop;
end $$;
