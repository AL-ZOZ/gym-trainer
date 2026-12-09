-- 0010: data export, account deletion, tombstone purge.

-- ------------------------------------------------------------------- export

-- The app role has no grant on auth.users, and must not get one. This helper
-- exposes only the caller's own account facts.
create or replace function app.account_info()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', u.id,
    'email', u.email,
    'created_at', u.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'email_confirmed_at', u.email_confirmed_at
  )
  from auth.users u
  where u.id = auth.uid();
$$;

revoke execute on function app.account_info() from public;
grant execute on function app.account_info() to authenticated;

create or replace function public.export_my_data()
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with me as (select auth.uid() as uid)
  select jsonb_build_object(
    'schema_version', app.schema_version(),
    'exported_at', now(),
    'user_id', (select uid from me),
    'account', app.account_info(),
    'profile', (select to_jsonb(p) from public.profiles p, me where p.id = me.uid),
    'onboarding_answers', (select to_jsonb(o) from public.onboarding_answers o, me where o.id = me.uid),
    'privacy_settings', coalesce((select jsonb_agg(to_jsonb(t)) from public.privacy_settings t, me where t.user_id = me.uid), '[]'::jsonb),
    'consent_events', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at) from public.consent_events t, me where t.user_id = me.uid), '[]'::jsonb),
    'workouts', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at) from public.workouts t, me where t.user_id = me.uid), '[]'::jsonb),
    'workout_exercises', coalesce((select jsonb_agg(to_jsonb(t)) from public.workout_exercises t, me where t.user_id = me.uid), '[]'::jsonb),
    'scheduled_workouts', coalesce((select jsonb_agg(to_jsonb(t)) from public.scheduled_workouts t, me where t.user_id = me.uid), '[]'::jsonb),
    'workout_sessions', coalesce((select jsonb_agg(to_jsonb(t) order by t.started_at) from public.workout_sessions t, me where t.user_id = me.uid), '[]'::jsonb),
    'session_sets', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at) from public.session_sets t, me where t.user_id = me.uid), '[]'::jsonb),
    'body_measurements', coalesce((select jsonb_agg(to_jsonb(t) order by t.measured_on) from public.body_measurements t, me where t.user_id = me.uid), '[]'::jsonb),
    'progress_photos', coalesce((select jsonb_agg(to_jsonb(t) order by t.taken_on) from public.progress_photos t, me where t.user_id = me.uid), '[]'::jsonb),
    'nutrition_targets', coalesce((select jsonb_agg(to_jsonb(t)) from public.nutrition_targets t, me where t.user_id = me.uid), '[]'::jsonb),
    'meal_logs', coalesce((select jsonb_agg(to_jsonb(t) order by t.logged_on) from public.meal_logs t, me where t.user_id = me.uid), '[]'::jsonb),
    'water_logs', coalesce((select jsonb_agg(to_jsonb(t) order by t.logged_on) from public.water_logs t, me where t.user_id = me.uid), '[]'::jsonb),
    'recovery_entries', coalesce((select jsonb_agg(to_jsonb(t) order by t.entry_date) from public.recovery_entries t, me where t.user_id = me.uid), '[]'::jsonb),
    'user_achievements', coalesce((select jsonb_agg(to_jsonb(t)) from public.user_achievements t, me where t.user_id = me.uid), '[]'::jsonb),
    'xp_events', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at) from public.xp_events t, me where t.user_id = me.uid), '[]'::jsonb),
    'ai_threads', coalesce((select jsonb_agg(to_jsonb(t)) from public.ai_threads t, me where t.user_id = me.uid), '[]'::jsonb),
    'ai_messages', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at) from public.ai_messages t, me where t.user_id = me.uid), '[]'::jsonb),
    'custom_foods', coalesce((select jsonb_agg(to_jsonb(t)) from public.foods t, me where t.created_by = me.uid), '[]'::jsonb),
    'photo_files', coalesce((select jsonb_agg(jsonb_build_object('bucket', 'progress-photos', 'path', t.storage_path))
                             from public.progress_photos t, me
                             where t.user_id = me.uid and t.deleted_at is null), '[]'::jsonb),
    'notes', jsonb_build_array(
      'Photo files are not embedded. The paths listed under photo_files are in the private progress-photos bucket; the app downloads them with the account that owns them.',
      'Rows with a deleted_at value were deleted in the app and are listed for completeness.'
    )
  );
$$;

comment on function public.export_my_data() is
  'Full JSON export of the caller''s own data. Runs with the caller''s RLS, so it can only ever return their rows.';

revoke execute on function public.export_my_data() from public;
grant execute on function public.export_my_data() to authenticated;

-- ------------------------------------------------------------------ deletion

-- Two-step path, both steps recorded:
--   1. request_account_deletion() marks the profile. The client then calls the
--      delete-account Edge Function, which removes photo files (only the
--      Storage API can delete the bytes) and then the auth user, which
--      cascades every row here.
--   2. If the client never reaches the function, the account is left marked
--      and app.purge_due_deletions() removes it after the grace period.

create or replace function public.request_account_deletion(p_grace_days integer default 7)
returns timestamptz
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := app.require_uid();
  due timestamptz;
begin
  if p_grace_days < 0 or p_grace_days > 30 then
    raise exception 'grace days must be between 0 and 30' using errcode = '22023';
  end if;

  update public.profiles
     set deletion_requested_at = now()
   where id = uid
   returning now() + make_interval(days => p_grace_days) into due;

  return due;
end;
$$;

create or replace function public.cancel_account_deletion()
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := app.require_uid();
begin
  update public.profiles set deletion_requested_at = null where id = uid;
end;
$$;

revoke execute on function public.request_account_deletion(integer) from public;
revoke execute on function public.cancel_account_deletion() from public;
grant execute on function public.request_account_deletion(integer) to authenticated;
grant execute on function public.cancel_account_deletion() to authenticated;

-- Service-role only. These never run for an app user.

create or replace function app.due_deletions()
returns table (user_id uuid, requested_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.deletion_requested_at
  from public.profiles p
  where p.deletion_requested_at is not null
    and p.deletion_requested_at < now() - interval '7 days';
$$;

create or replace function app.purge_due_deletions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer;
begin
  with due as (
    select p.id from public.profiles p
    where p.deletion_requested_at is not null
      and p.deletion_requested_at < now() - interval '7 days'
  )
  delete from auth.users u using due
  where u.id = due.id;
  get diagnostics removed = row_count;
  return removed;
end;
$$;

comment on function app.purge_due_deletions() is
  'Backstop for accounts marked for deletion whose client never called the Edge Function. Rows cascade; photo files are left for the function or a manual bucket sweep.';

create or replace function public.purge_tombstones(p_days integer default 180)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  cutoff timestamptz := now() - make_interval(days => greatest(p_days, 30));
  removed integer := 0;
  t text;
  step integer;
  soft_tables text[] := array[
    'workouts','workout_exercises','scheduled_workouts','workout_sessions','session_sets',
    'body_measurements','progress_photos','nutrition_targets','meal_logs','water_logs',
    'recovery_entries','user_achievements','ai_threads','ai_messages'
  ];
begin
  foreach t in array soft_tables loop
    execute format('delete from public.%I where deleted_at is not null and deleted_at < $1', t)
      using cutoff;
    get diagnostics step = row_count;
    removed := removed + step;
  end loop;
  return removed;
end;
$$;

comment on function public.purge_tombstones(integer) is
  'Drops soft-deleted rows older than p_days so the 500 MB free database does not fill with tombstones.';

revoke execute on function app.due_deletions() from public;
revoke execute on function app.purge_due_deletions() from public;
revoke execute on function public.purge_tombstones(integer) from public;
grant execute on function app.due_deletions() to service_role;
grant execute on function app.purge_due_deletions() to service_role;
grant execute on function public.purge_tombstones(integer) to service_role;
