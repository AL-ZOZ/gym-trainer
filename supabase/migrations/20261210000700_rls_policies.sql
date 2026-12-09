-- 0007: grants and row level security.
--
-- Model: the API reaches Postgres as `anon` (no JWT) or `authenticated` (JWT).
-- Every policy is written for those two roles only. `service_role` bypasses RLS
-- by design and is never used in the app.
--
-- Rules used throughout:
--   * (select auth.uid()) is wrapped in a subselect so Postgres evaluates it
--     once per statement instead of once per row.
--   * A table with RLS on and no matching policy returns zero rows, so a
--     missing policy fails closed.

grant usage on schema public to anon, authenticated;

-- Future tables start with no anon access and no write access by default.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on tables from authenticated;

revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------- user tables

do $$
declare
  t text;
  user_tables text[] := array[
    'workouts',
    'workout_exercises',
    'scheduled_workouts',
    'workout_sessions',
    'session_sets',
    'body_measurements',
    'progress_photos',
    'nutrition_targets',
    'meal_logs',
    'water_logs',
    'recovery_entries',
    'user_achievements',
    'ai_threads',
    'ai_messages',
    'privacy_settings'
  ];
begin
  foreach t in array user_tables loop
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    execute format('drop policy if exists %I on public.%I', t || '_own_select', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      t || '_own_select', t);

    execute format('drop policy if exists %I on public.%I', t || '_own_insert', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      t || '_own_insert', t);

    execute format('drop policy if exists %I on public.%I', t || '_own_update', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || '_own_update', t);

    execute format('drop policy if exists %I on public.%I', t || '_own_delete', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      t || '_own_delete', t);
  end loop;
end;
$$;

-- ------------------------------------------------------------------ append only

-- Consent trail and XP ledger: a user may add and read their own rows, never
-- rewrite or remove one. No update or delete policy exists on purpose.
do $$
declare
  t text;
  append_only text[] := array['consent_events', 'xp_events'];
begin
  foreach t in array append_only loop
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert on public.%I to authenticated', t);

    execute format('drop policy if exists %I on public.%I', t || '_own_select', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      t || '_own_select', t);

    execute format('drop policy if exists %I on public.%I', t || '_own_insert', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      t || '_own_insert', t);
  end loop;
end;
$$;

-- ------------------------------------------------- owner column is the primary key

revoke all on public.profiles from anon;
revoke all on public.onboarding_answers from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.onboarding_answers to authenticated;

drop policy if exists profiles_own_select on public.profiles;
create policy profiles_own_select on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists profiles_own_insert on public.profiles;
create policy profiles_own_insert on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists profiles_own_delete on public.profiles;
create policy profiles_own_delete on public.profiles
  for delete to authenticated using ((select auth.uid()) = id);

drop policy if exists onboarding_answers_own_select on public.onboarding_answers;
create policy onboarding_answers_own_select on public.onboarding_answers
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists onboarding_answers_own_insert on public.onboarding_answers;
create policy onboarding_answers_own_insert on public.onboarding_answers
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists onboarding_answers_own_update on public.onboarding_answers;
create policy onboarding_answers_own_update on public.onboarding_answers
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists onboarding_answers_own_delete on public.onboarding_answers;
create policy onboarding_answers_own_delete on public.onboarding_answers
  for delete to authenticated using ((select auth.uid()) = id);

-- ------------------------------------------------------------------- catalog

-- Read for any signed-in user, write for nobody. No insert/update/delete policy
-- exists, so catalog writes need a migration or the service role.
do $$
declare
  t text;
  catalog_tables text[] := array['muscle_groups', 'muscles', 'exercises', 'exercise_muscles', 'achievements'];
begin
  foreach t in array catalog_tables loop
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);

    execute format('drop policy if exists %I on public.%I', t || '_read_all', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (true)',
      t || '_read_all', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------- foods

-- Shared rows (created_by is null) plus the user's own rows. A user can add,
-- edit and remove only their own food rows.
revoke all on public.foods from anon;
grant select, insert, update, delete on public.foods to authenticated;

drop policy if exists foods_read on public.foods;
create policy foods_read on public.foods
  for select to authenticated
  using (created_by is null or created_by = (select auth.uid()));

drop policy if exists foods_insert_own on public.foods;
create policy foods_insert_own on public.foods
  for insert to authenticated
  with check (created_by = (select auth.uid()));

drop policy if exists foods_update_own on public.foods;
create policy foods_update_own on public.foods
  for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()));

drop policy if exists foods_delete_own on public.foods;
create policy foods_delete_own on public.foods
  for delete to authenticated
  using (created_by = (select auth.uid()));

-- ------------------------------------------------------------- sync metadata

revoke all on public.sync_epoch from anon;
grant select on public.sync_epoch to authenticated;

drop policy if exists sync_epoch_read on public.sync_epoch;
create policy sync_epoch_read on public.sync_epoch
  for select to authenticated using (true);

-- Internal helper functions are not callable through the API.
revoke execute on all functions in schema app from anon;
grant execute on all functions in schema app to authenticated, service_role;
