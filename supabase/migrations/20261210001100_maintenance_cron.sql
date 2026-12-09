-- 0011: scheduled maintenance, only where pg_cron is available.
--
-- Supabase Cron is a Postgres module on the platform. This block is a no-op when the
-- extension is missing (for example on a local Postgres used for tests), so the
-- migrations still apply cleanly.

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;

    perform cron.unschedule('purge-tombstones')
      where exists (select 1 from cron.job where jobname = 'purge-tombstones');

    perform cron.schedule(
      'purge-tombstones',
      '15 3 * * *',
      'select public.purge_tombstones(180)'
    );

    perform cron.unschedule('purge-due-deletions')
      where exists (select 1 from cron.job where jobname = 'purge-due-deletions');

    perform cron.schedule(
      'purge-due-deletions',
      '45 3 * * *',
      'select app.purge_due_deletions()'
    );
  else
    raise notice 'pg_cron not available here; maintenance jobs were not scheduled.';
  end if;
end;
$$;
