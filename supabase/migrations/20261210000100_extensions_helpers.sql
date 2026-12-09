-- 0001: extensions, internal helper schema, sync bookkeeping
-- Apply order matters: this file must run first.

-- gen_random_uuid() is built into Postgres 13+, so no pgcrypto dependency.
-- pg_trgm powers fuzzy name search in Arabic and English. It ships with every
-- Supabase project; the guard keeps the migrations runnable on a bare Postgres.
do $$
begin
  create extension if not exists pg_trgm with schema extensions;
exception
  when others then
    begin
      create extension if not exists pg_trgm;
    exception
      when others then
        raise notice 'pg_trgm unavailable on this server; fuzzy-search indexes are skipped.';
    end;
end;
$$;

create schema if not exists app;
comment on schema app is
  'Internal helpers. Not exposed through the API (PostgREST serves public only).';

revoke all on schema app from public;
grant usage on schema app to anon, authenticated, service_role;

-- Bumped only when the client must change how it reads/writes. Clients compare
-- this against their stored value and force a full resync on mismatch.
create or replace function app.schema_version()
returns text
language sql
immutable
as $$ select '1.0.0'::text $$;

-- Server-authoritative timestamps and revision counter.
-- updated_at uses clock_timestamp() so rows written in one transaction still
-- get distinct, increasing values for the sync cursor.
create or replace function app.sync_touch()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    new.rev := coalesce(old.rev, 0) + 1;
  else
    new.rev := 1;
    new.created_at := coalesce(new.created_at, clock_timestamp());
  end if;
  new.updated_at := clock_timestamp();
  -- client_updated_at is informational (device clock). Keep what the client
  -- sent so a conflict can be shown to the user; never use it for ordering.
  new.client_updated_at := coalesce(new.client_updated_at, new.updated_at);
  return new;
end;
$$;

comment on function app.sync_touch() is
  'Sets updated_at/rev on write. Never let a client choose updated_at.';

-- Ownership columns are immutable after insert.
create or replace function app.forbid_owner_change()
returns trigger
language plpgsql
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'user_id is immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Child rows must belong to the same user as their parent row.
-- Called as: app.enforce_parent_owner('workouts', 'workout_id')
-- Security definer on purpose: it must see the parent row even when the caller
-- cannot, so a cross-user insert gets the same explicit rejection instead of a
-- confusing "parent row missing". It only reads one owner id and raises.
create or replace function app.enforce_parent_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent_table text := tg_argv[0];
  parent_col   text := tg_argv[1];
  parent_user  uuid;
begin
  execute format('select user_id from public.%I where id = $1', parent_table)
    into parent_user
    using (to_jsonb(new) ->> parent_col)::uuid;

  if parent_user is null then
    raise exception 'parent row missing in %', parent_table using errcode = '23503';
  end if;
  if new.user_id is distinct from parent_user then
    raise exception 'row owner does not match parent owner' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Hard stop for any RPC that needs a signed-in user.
create or replace function app.require_uid()
returns uuid
language plpgsql
stable
as $$
declare u uuid := auth.uid();
begin
  if u is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  return u;
end;
$$;

alter default privileges in schema app grant execute on functions to authenticated, service_role;
grant execute on all functions in schema app to authenticated, service_role;

-- Single-row table. Bumping `epoch` tells every client its sync cursor is
-- unusable and it must pull everything again (used after a hard reset, a
-- restore from backup, or a breaking schema change).
create table if not exists public.sync_epoch (
  id smallint primary key default 1,
  epoch uuid not null default gen_random_uuid(),
  note text,
  updated_at timestamptz not null default now(),
  constraint sync_epoch_single_row check (id = 1)
);

insert into public.sync_epoch (id, note)
values (1, 'initial')
on conflict (id) do nothing;

alter table public.sync_epoch enable row level security;
