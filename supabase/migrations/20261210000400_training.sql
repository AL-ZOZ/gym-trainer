-- 0004: workouts, planned sessions, logged sessions and sets.

create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  description text,
  goal text,
  is_template boolean not null default false,
  source text not null default 'user',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint workouts_name_len check (char_length(btrim(name)) between 1 and 120),
  constraint workouts_description_len
    check (description is null or char_length(description) <= 2000),
  constraint workouts_source check (source in ('user','ai','plan')),
  constraint workouts_goal
    check (goal is null or goal in (
      'hypertrophy','fat_loss','strength','recomposition',
      'general_fitness','endurance','athletic_performance','mobility'))
);

create table if not exists public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  position smallint not null,
  target_sets smallint,
  target_reps_min smallint,
  target_reps_max smallint,
  target_weight_kg numeric(6,2),
  rest_seconds smallint,
  superset_group text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint workout_exercises_position check (position between 0 and 200),
  constraint workout_exercises_sets
    check (target_sets is null or target_sets between 1 and 20),
  constraint workout_exercises_reps check (
    (target_reps_min is null and target_reps_max is null)
    or (target_reps_min between 1 and 100 and target_reps_max between 1 and 100
        and target_reps_max >= target_reps_min)),
  constraint workout_exercises_weight
    check (target_weight_kg is null or target_weight_kg between 0 and 2000),
  constraint workout_exercises_rest
    check (rest_seconds is null or rest_seconds between 0 and 900),
  constraint workout_exercises_notes_len
    check (notes is null or char_length(notes) <= 500),
  constraint workout_exercises_unique_position unique (workout_id, position)
);

create table if not exists public.scheduled_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workout_id uuid not null references public.workouts(id) on delete cascade,
  scheduled_date date not null,
  status text not null default 'planned',
  session_id uuid,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint scheduled_workouts_status
    check (status in ('planned','completed','skipped','moved')),
  constraint scheduled_workouts_unique unique (user_id, workout_id, scheduled_date)
);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  workout_id uuid references public.workouts(id) on delete set null,
  status text not null default 'in_progress',
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer,
  local_date date not null,
  perceived_exertion smallint,
  mood text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint workout_sessions_status
    check (status in ('in_progress','completed','abandoned')),
  constraint workout_sessions_duration
    check (duration_seconds is null or duration_seconds between 0 and 86400),
  constraint workout_sessions_rpe
    check (perceived_exertion is null or perceived_exertion between 1 and 10),
  constraint workout_sessions_notes_len
    check (notes is null or char_length(notes) <= 2000),
  constraint workout_sessions_order check (ended_at is null or ended_at >= started_at)
);

comment on table public.workout_sessions is
  'A logged session. local_date is the user''s calendar date at the gym, so a 1am session counts for the previous day when the user says so.';

create table if not exists public.session_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  set_index smallint not null,
  is_warmup boolean not null default false,
  reps smallint,
  weight_kg numeric(6,2),
  rpe numeric(3,1),
  rest_seconds smallint,
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint session_sets_index check (set_index between 1 and 100),
  constraint session_sets_reps check (reps is null or reps between 0 and 500),
  constraint session_sets_weight
    check (weight_kg is null or weight_kg between 0 and 2000),
  constraint session_sets_rpe check (rpe is null or rpe between 1 and 10),
  constraint session_sets_rest
    check (rest_seconds is null or rest_seconds between 0 and 900),
  constraint session_sets_notes_len
    check (notes is null or char_length(notes) <= 500),
  -- Natural key. Two devices that log the same set produce one row, and a
  -- retried offline push hits this instead of duplicating the set.
  constraint session_sets_natural_key unique (session_id, exercise_id, set_index, is_warmup)
);

comment on constraint session_sets_natural_key on public.session_sets is
  'Makes offline pushes idempotent: a duplicate insert is a no-op, not an error the client must handle.';

create index if not exists workouts_user_updated_idx on public.workouts (user_id, updated_at);
create index if not exists workout_exercises_user_updated_idx on public.workout_exercises (user_id, updated_at);
create index if not exists workout_exercises_workout_idx on public.workout_exercises (workout_id, position);
create index if not exists scheduled_workouts_user_updated_idx on public.scheduled_workouts (user_id, updated_at);
create index if not exists scheduled_workouts_date_idx on public.scheduled_workouts (user_id, scheduled_date);
create index if not exists workout_sessions_user_updated_idx on public.workout_sessions (user_id, updated_at);
create index if not exists workout_sessions_user_date_idx on public.workout_sessions (user_id, local_date desc);
create index if not exists workout_sessions_open_idx
  on public.workout_sessions (user_id) where status = 'in_progress';
create index if not exists session_sets_user_updated_idx on public.session_sets (user_id, updated_at);
create index if not exists session_sets_session_idx on public.session_sets (session_id);
create index if not exists session_sets_exercise_idx on public.session_sets (user_id, exercise_id);

alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.scheduled_workouts enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.session_sets enable row level security;

create trigger workouts_sync_touch before insert or update on public.workouts
  for each row execute function app.sync_touch();
create trigger workouts_owner_immutable before update on public.workouts
  for each row execute function app.forbid_owner_change();
create trigger workout_exercises_sync_touch before insert or update on public.workout_exercises
  for each row execute function app.sync_touch();
create trigger workout_exercises_owner_immutable before update on public.workout_exercises
  for each row execute function app.forbid_owner_change();
create trigger workout_exercises_parent_owner
  before insert or update of user_id, workout_id on public.workout_exercises
  for each row execute function app.enforce_parent_owner('workouts', 'workout_id');
create trigger scheduled_workouts_sync_touch before insert or update on public.scheduled_workouts
  for each row execute function app.sync_touch();
create trigger scheduled_workouts_owner_immutable before update on public.scheduled_workouts
  for each row execute function app.forbid_owner_change();
create trigger scheduled_workouts_parent_owner
  before insert or update of user_id, workout_id on public.scheduled_workouts
  for each row execute function app.enforce_parent_owner('workouts', 'workout_id');
create trigger workout_sessions_sync_touch before insert or update on public.workout_sessions
  for each row execute function app.sync_touch();
create trigger workout_sessions_owner_immutable before update on public.workout_sessions
  for each row execute function app.forbid_owner_change();
create trigger session_sets_sync_touch before insert or update on public.session_sets
  for each row execute function app.sync_touch();
create trigger session_sets_owner_immutable before update on public.session_sets
  for each row execute function app.forbid_owner_change();
create trigger session_sets_parent_owner
  before insert or update of user_id, session_id on public.session_sets
  for each row execute function app.enforce_parent_owner('workout_sessions', 'session_id');

-- Added after both tables exist (workout_sessions is created above).
alter table public.scheduled_workouts
  drop constraint if exists scheduled_workouts_session_fk;
alter table public.scheduled_workouts
  add constraint scheduled_workouts_session_fk
  foreign key (session_id) references public.workout_sessions(id) on delete set null;
