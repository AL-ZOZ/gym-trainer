-- 0009: read views and the sync pull endpoint.
--
-- Every view is security_invoker, so the caller's RLS policies apply. Without
-- that option a view runs as its owner and would hand one user another user's
-- rows.

create or replace view public.v_exercise_details
with (security_invoker = on) as
select
  e.id,
  e.slug,
  e.name_en,
  e.name_ar,
  e.difficulty,
  e.mechanics,
  e.force,
  e.primary_muscle_group_id,
  e.equipment,
  e.animation_key,
  e.is_published,
  e.search,
  coalesce((
    select jsonb_agg(jsonb_build_object('muscle_id', em.muscle_id, 'role', em.role)
                     order by case em.role when 'primary' then 0 when 'secondary' then 1 else 2 end)
    from public.exercise_muscles em
    where em.exercise_id = e.id
  ), '[]'::jsonb) as muscles
from public.exercises e;

comment on view public.v_exercise_details is
  'Exercise row plus its muscle roles, ready for 3D activation highlighting.';

create or replace view public.v_personal_records
with (security_invoker = on) as
select
  s.user_id,
  s.exercise_id,
  max(s.weight_kg) as best_weight_kg,
  max(round(s.weight_kg * (1 + s.reps / 30.0), 1)) as best_estimated_1rm,
  max(s.reps) as best_reps,
  max(s.completed_at) as last_set_at,
  count(*) as working_sets
from public.session_sets s
where s.deleted_at is null
  and s.is_warmup = false
  and s.weight_kg is not null
  and s.reps is not null
group by s.user_id, s.exercise_id;

comment on column public.v_personal_records.best_estimated_1rm is
  'Epley estimate from the best logged set. An estimate, not a tested max.';

create or replace view public.v_weekly_volume
with (security_invoker = on) as
select
  s.user_id,
  date_trunc('week', ws.local_date)::date as week_start,
  e.primary_muscle_group_id,
  sum(coalesce(s.weight_kg, 0) * coalesce(s.reps, 0)) as volume_kg,
  count(*) as working_sets
from public.session_sets s
join public.workout_sessions ws on ws.id = s.session_id
join public.exercises e on e.id = s.exercise_id
where s.deleted_at is null
  and ws.deleted_at is null
  and ws.status = 'completed'
  and s.is_warmup = false
group by 1, 2, 3;

create or replace view public.v_training_streak
with (security_invoker = on) as
with trained_days as (
  select distinct ws.user_id, ws.local_date
  from public.workout_sessions ws
  where ws.status = 'completed' and ws.deleted_at is null
),
runs as (
  select
    d.user_id,
    d.local_date,
    d.local_date - (row_number() over (partition by d.user_id order by d.local_date))::int as run_key
  from trained_days d
),
latest_run as (
  select distinct on (r.user_id) r.user_id, r.run_key, r.local_date as last_trained_on
  from runs r
  order by r.user_id, r.local_date desc
)
select
  r.user_id,
  l.last_trained_on,
  (current_date - l.last_trained_on) as days_since_last,
  case when (current_date - l.last_trained_on) <= 1 then count(*) else 0 end as current_streak_days
from runs r
join latest_run l on l.user_id = r.user_id and l.run_key = r.run_key
group by r.user_id, l.last_trained_on;

create or replace view public.v_daily_nutrition
with (security_invoker = on) as
select
  m.user_id,
  m.logged_on,
  sum(m.kcal) as kcal,
  sum(m.protein_g) as protein_g,
  sum(m.carbs_g) as carbs_g,
  sum(m.fat_g) as fat_g,
  count(*) as entries
from public.meal_logs m
where m.deleted_at is null
group by m.user_id, m.logged_on;

create or replace view public.v_daily_water
with (security_invoker = on) as
select w.user_id, w.logged_on, sum(w.ml) as ml
from public.water_logs w
where w.deleted_at is null
group by w.user_id, w.logged_on;

create or replace view public.v_user_level
with (security_invoker = on) as
select
  x.user_id,
  coalesce(sum(x.xp), 0)::int as total_xp,
  greatest(1, floor(sqrt(greatest(coalesce(sum(x.xp), 0), 0) / 100.0))::int + 1) as level
from public.xp_events x
group by x.user_id;

comment on view public.v_user_level is
  'Level = floor(sqrt(total_xp / 100)) + 1. Computed from the ledger, never stored.';

-- --------------------------------------------------------------- sync endpoint

-- One round trip for a client that just came back online: every table this
-- user owns, changed since the cursor, tombstones included. RLS applies
-- because the function is security invoker.
create or replace function public.sync_pull(
  p_since timestamptz default 'epoch'::timestamptz,
  p_limit integer default 500
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'schema_version', app.schema_version(),
    'epoch', (select s.epoch from public.sync_epoch s where s.id = 1),
    'server_time', now(),
    'since', p_since,
    'profiles', coalesce((select jsonb_agg(t) from (
      select * from public.profiles where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'onboarding_answers', coalesce((select jsonb_agg(t) from (
      select * from public.onboarding_answers where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'privacy_settings', coalesce((select jsonb_agg(t) from (
      select * from public.privacy_settings where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'workouts', coalesce((select jsonb_agg(t) from (
      select * from public.workouts where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'workout_exercises', coalesce((select jsonb_agg(t) from (
      select * from public.workout_exercises where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'scheduled_workouts', coalesce((select jsonb_agg(t) from (
      select * from public.scheduled_workouts where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'workout_sessions', coalesce((select jsonb_agg(t) from (
      select * from public.workout_sessions where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'session_sets', coalesce((select jsonb_agg(t) from (
      select * from public.session_sets where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'body_measurements', coalesce((select jsonb_agg(t) from (
      select * from public.body_measurements where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'progress_photos', coalesce((select jsonb_agg(t) from (
      select * from public.progress_photos where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'nutrition_targets', coalesce((select jsonb_agg(t) from (
      select * from public.nutrition_targets where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'meal_logs', coalesce((select jsonb_agg(t) from (
      select * from public.meal_logs where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'water_logs', coalesce((select jsonb_agg(t) from (
      select * from public.water_logs where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'recovery_entries', coalesce((select jsonb_agg(t) from (
      select * from public.recovery_entries where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'user_achievements', coalesce((select jsonb_agg(t) from (
      select * from public.user_achievements where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'xp_events', coalesce((select jsonb_agg(t) from (
      select * from public.xp_events where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'ai_threads', coalesce((select jsonb_agg(t) from (
      select * from public.ai_threads where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'ai_messages', coalesce((select jsonb_agg(t) from (
      select * from public.ai_messages where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb),
    'consent_events', coalesce((select jsonb_agg(t) from (
      select * from public.consent_events where updated_at > p_since order by updated_at limit p_limit) t), '[]'::jsonb)
  );
$$;

comment on function public.sync_pull(timestamptz, integer) is
  'Pull every changed row for the caller. If a table comes back at p_limit rows, pull again with that table''s max updated_at as the new cursor.';

grant select on
  public.v_exercise_details,
  public.v_personal_records,
  public.v_weekly_volume,
  public.v_training_streak,
  public.v_daily_nutrition,
  public.v_daily_water,
  public.v_user_level
to authenticated;

revoke execute on function public.sync_pull(timestamptz, integer) from public;
grant execute on function public.sync_pull(timestamptz, integer) to authenticated;
