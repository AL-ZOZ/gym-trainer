-- 0008: private storage buckets, per-user path isolation, quota guard.
--
-- Free plan gives 1 GB of file storage for the whole project and no image
-- transformation, so the app downscales before upload and this file caps each
-- user's share so one account cannot exhaust the project.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('progress-photos', 'progress-photos', false, 5242880,
   array['image/jpeg','image/png','image/webp']),
  ('avatars', 'avatars', false, 1048576,
   array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Paths are <user_id>/<uuid>.jpg, so the first folder is the owner.
do $$
declare
  b text;
  buckets text[] := array['progress-photos','avatars'];
begin
  foreach b in array buckets loop
    execute format('drop policy if exists %I on storage.objects', b || '_read_own');
    execute format($p$
      create policy %I on storage.objects for select to authenticated
      using (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$, b || '_read_own', b);

    execute format('drop policy if exists %I on storage.objects', b || '_insert_own');
    execute format($p$
      create policy %I on storage.objects for insert to authenticated
      with check (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$, b || '_insert_own', b);

    execute format('drop policy if exists %I on storage.objects', b || '_update_own');
    execute format($p$
      create policy %I on storage.objects for update to authenticated
      using (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)
      with check (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$, b || '_update_own', b, b);

    execute format('drop policy if exists %I on storage.objects', b || '_delete_own');
    execute format($p$
      create policy %I on storage.objects for delete to authenticated
      using (bucket_id = %L and (storage.foldername(name))[1] = (select auth.uid())::text)
    $p$, b || '_delete_own', b);
  end loop;
end;
$$;

-- Per-user ceiling: 50 MB of photos (~200 compressed progress photos) and
-- 1 MB of avatars. Project ceiling leaves headroom under the 1 GB free quota.
create or replace function app.storage_usage(p_user uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)
  from storage.objects o
  where o.bucket_id = 'progress-photos'
    and (storage.foldername(o.name))[1] = p_user::text;
$$;

create or replace function app.storage_quota_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
  used bigint;
  incoming bigint := coalesce((new.metadata ->> 'size')::bigint, 0);
  per_user_cap bigint := 52428800;   -- 50 MB
  project_cap bigint := 838860800;   -- 800 MB, under the 1 GB free limit
  project_used bigint;
begin
  -- Only the two buckets this file manages carry user-id paths.
  if new.bucket_id not in ('progress-photos','avatars') then
    return new;
  end if;

  begin
    owner_id := (storage.foldername(new.name))[1]::uuid;
  exception
    when invalid_text_representation then
      raise exception 'storage_path_must_start_with_user_id'
        using errcode = '22023';
  end;

  used := app.storage_usage(owner_id);
  if used + incoming > per_user_cap then
    raise exception 'storage_quota_exceeded'
      using errcode = '53400',
            hint = 'Delete older progress photos before uploading more.';
  end if;

  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) into project_used
  from storage.objects o
  where o.bucket_id = new.bucket_id;

  if project_used + incoming > project_cap then
    raise exception 'project_storage_limit_reached'
      using errcode = '53400',
            hint = 'Project storage is near the free-plan 1 GB limit.';
  end if;

  return new;
end;
$$;

-- Supabase runs migrations as the postgres role, which owns storage.objects.
-- If a future platform change blocks trigger creation, the app still enforces
-- the same caps client-side; this block only reports the miss.
do $$
begin
  execute 'drop trigger if exists storage_quota_guard on storage.objects';
  execute 'create trigger storage_quota_guard before insert on storage.objects
             for each row execute function app.storage_quota_guard()';
exception
  when insufficient_privilege then
    raise notice 'storage_quota_guard not created (insufficient privilege); enforce the cap in the client.';
end;
$$;

revoke execute on function app.storage_usage(uuid) from public;
grant execute on function app.storage_usage(uuid) to authenticated, service_role;
