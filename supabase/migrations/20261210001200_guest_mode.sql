-- 0012: guest (anonymous) use before signup.
--
-- Model, decided 10 Dec 2026:
--   * Anonymous sign-ins are enabled in Auth settings. A guest gets a real
--     auth.users row with is_anonymous = true, so every table, policy and
--     trigger in this schema already works for them with no special case.
--   * A guest who creates an account upgrades in place with
--     auth.updateUser({ email, password }). The user id never changes, so no
--     data moves and nothing is lost.
--   * A guest who signs in to an existing account keeps their local mirror and
--     re-pushes it under the new user id. The client owns that merge, because
--     it already holds every row offline.
--
-- Guests cannot be reached by email, so their rows are cleaned up after a long
-- idle period. 90 days is deliberately generous.

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'auth' and table_name = 'users' and column_name = 'is_anonymous'
  ) then
    execute $fn$
      create or replace function app.purge_stale_guests(p_days integer default 90)
      returns integer
      language plpgsql
      security definer
      set search_path = ''
      as $body$
      declare
        removed integer;
      begin
        with stale as (
          select u.id
          from auth.users u
          where u.is_anonymous = true
            and coalesce(u.last_sign_in_at, u.created_at) < now() - make_interval(days => greatest(p_days, 30))
        )
        delete from auth.users u using stale
        where u.id = stale.id;
        get diagnostics removed = row_count;
        return removed;
      end;
      $body$;
    $fn$;

    execute 'revoke execute on function app.purge_stale_guests(integer) from public';
    execute 'grant execute on function app.purge_stale_guests(integer) to service_role';
  else
    raise notice 'auth.users.is_anonymous not present; guest cleanup skipped.';
  end if;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('purge-stale-guests')
      where exists (select 1 from cron.job where jobname = 'purge-stale-guests');
    perform cron.schedule(
      'purge-stale-guests',
      '5 4 * * *',
      'select app.purge_stale_guests(90)'
    );
  else
    raise notice 'pg_cron not available here; guest cleanup was not scheduled.';
  end if;
end;
$$;
