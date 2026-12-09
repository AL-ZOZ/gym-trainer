-- 0002: profile, onboarding answers, privacy controls, consent log.
-- One row per auth user, created by a trigger on auth.users.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  date_of_birth date,
  gender text,
  height_cm numeric(5,1),
  weight_kg numeric(5,1),
  unit_system text not null default 'metric',
  locale text not null default 'ar',
  timezone text not null default 'Africa/Cairo',
  avatar_path text,
  onboarding_completed_at timestamptz,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint profiles_display_name_len
    check (display_name is null or char_length(btrim(display_name)) between 1 and 80),
  constraint profiles_gender
    check (gender is null or gender in ('male','female','other','prefer_not_to_say')),
  constraint profiles_height
    check (height_cm is null or height_cm between 50 and 260),
  constraint profiles_weight
    check (weight_kg is null or weight_kg between 20 and 400),
  constraint profiles_units check (unit_system in ('metric','imperial')),
  constraint profiles_locale check (locale in ('ar','en')),
  constraint profiles_timezone_len check (char_length(timezone) between 1 and 64),
  constraint profiles_avatar_path_len
    check (avatar_path is null or char_length(avatar_path) between 1 and 256)
);

comment on table public.profiles is 'One row per auth user. Owner column is id (== auth.users.id).';
comment on column public.profiles.deletion_requested_at is
  'Set when the user asks for deletion with a grace period. NULL means no pending deletion.';

create table if not exists public.onboarding_answers (
  id uuid primary key references public.profiles(id) on delete cascade,
  experience_level text,
  primary_goal text,
  training_location text,
  equipment text[] not null default '{}',
  weekly_frequency smallint,
  session_minutes smallint,
  target_muscles text[] not null default '{}',
  dietary_preferences text[] not null default '{}',
  activity_level text,
  injuries text,
  notes text,
  extra jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint onboarding_experience
    check (experience_level is null or experience_level in ('beginner','intermediate','advanced')),
  constraint onboarding_goal
    check (primary_goal is null or primary_goal in (
      'hypertrophy','fat_loss','strength','recomposition',
      'general_fitness','endurance','athletic_performance','mobility')),
  constraint onboarding_location
    check (training_location is null or training_location in ('gym','home','both')),
  constraint onboarding_frequency
    check (weekly_frequency is null or weekly_frequency between 1 and 7),
  constraint onboarding_session_minutes
    check (session_minutes is null or session_minutes between 10 and 240),
  constraint onboarding_activity
    check (activity_level is null or activity_level in (
      'sedentary','light','moderate','active','very_active')),
  constraint onboarding_equipment_len
    check (array_length(equipment, 1) is null or array_length(equipment, 1) <= 30),
  constraint onboarding_target_muscles_len
    check (array_length(target_muscles, 1) is null or array_length(target_muscles, 1) <= 12),
  constraint onboarding_diet_len
    check (array_length(dietary_preferences, 1) is null or array_length(dietary_preferences, 1) <= 20),
  constraint onboarding_injuries_len
    check (injuries is null or char_length(injuries) <= 1000),
  constraint onboarding_notes_len
    check (notes is null or char_length(notes) <= 2000),
  constraint onboarding_extra_object
    check (jsonb_typeof(extra) = 'object')
);

create table if not exists public.privacy_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile_visibility text not null default 'private',
  allow_social boolean not null default false,
  leaderboard_opt_in boolean not null default false,
  share_workout_summaries boolean not null default false,
  ai_history_enabled boolean not null default true,
  analytics_opt_in boolean not null default false,
  health_data_consent boolean not null default false,
  health_data_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint privacy_visibility
    check (profile_visibility in ('private','friends','public')),
  constraint privacy_health_consent_pair
    check ((health_data_consent = false) or (health_data_consent_at is not null))
);

comment on table public.privacy_settings is
  'Social, analytics and health-data switches. Every optional data flow reads these.';

create table if not exists public.consent_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,
  policy_version text not null,
  granted boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint consent_kind
    check (kind in ('terms','privacy','health_data','analytics','ai_training')),
  constraint consent_policy_version_len
    check (char_length(policy_version) between 1 and 32)
);

comment on table public.consent_events is
  'Append-only consent trail. Insert and select only; no update or delete policy exists.';

create index if not exists profiles_updated_idx on public.profiles (updated_at);
create index if not exists onboarding_answers_updated_idx on public.onboarding_answers (updated_at);
create index if not exists privacy_settings_updated_idx on public.privacy_settings (updated_at);
create index if not exists consent_events_user_idx on public.consent_events (user_id, created_at desc);

-- Keep RLS on from the moment the table exists, so a later policy mistake
-- fails closed instead of exposing rows.
alter table public.profiles enable row level security;
alter table public.onboarding_answers enable row level security;
alter table public.privacy_settings enable row level security;
alter table public.consent_events enable row level security;

create trigger profiles_sync_touch before insert or update on public.profiles
  for each row execute function app.sync_touch();
create trigger onboarding_answers_sync_touch before insert or update on public.onboarding_answers
  for each row execute function app.sync_touch();
create trigger privacy_settings_sync_touch before insert or update on public.privacy_settings
  for each row execute function app.sync_touch();
create trigger privacy_settings_owner_immutable before update on public.privacy_settings
  for each row execute function app.forbid_owner_change();
create trigger consent_events_sync_touch before insert or update on public.consent_events
  for each row execute function app.sync_touch();
create trigger consent_events_owner_immutable before update on public.consent_events
  for each row execute function app.forbid_owner_change();

-- Every new auth user gets the three rows the app assumes exist.
create or replace function app.on_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta_locale text;
begin
  meta_locale := case
    when new.raw_user_meta_data ->> 'locale' in ('ar','en')
      then new.raw_user_meta_data ->> 'locale'
    else 'ar'
  end;

  insert into public.profiles (id, display_name, locale)
  values (new.id, nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name','')), ''), meta_locale)
  on conflict (id) do nothing;

  insert into public.onboarding_answers (id) values (new.id)
  on conflict (id) do nothing;

  insert into public.privacy_settings (user_id) values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function app.on_auth_user_created();
