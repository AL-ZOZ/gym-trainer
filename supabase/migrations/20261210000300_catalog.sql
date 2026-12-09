-- 0003: shared catalog: muscle groups, muscles, exercises, exercise->muscle
-- roles, and the food database. Read-only for app users; written by migrations
-- or the service role only.

create table if not exists public.muscle_groups (
  id text primary key,
  name_en text not null,
  name_ar text not null,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint muscle_groups_id_slug check (id ~ '^[a-z0-9_]{2,40}$'),
  constraint muscle_groups_name_len check (char_length(name_en) between 1 and 80)
);

create table if not exists public.muscles (
  id text primary key,
  muscle_group_id text not null references public.muscle_groups(id) on delete restrict,
  name_en text not null,
  name_ar text not null,
  latin_name text,
  description_en text,
  description_ar text,
  function_en text,
  function_ar text,
  origin_en text,
  insertion_en text,
  movements text[] not null default '{}',
  view_side text not null default 'both',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint muscles_id_slug check (id ~ '^[a-z0-9_]{2,60}$'),
  constraint muscles_view_side check (view_side in ('front','back','both')),
  constraint muscles_movements_len
    check (array_length(movements, 1) is null or array_length(movements, 1) <= 20)
);

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_ar text not null,
  description_en text,
  description_ar text,
  primary_muscle_group_id text not null references public.muscle_groups(id) on delete restrict,
  equipment text[] not null default '{}',
  difficulty text not null default 'beginner',
  mechanics text,
  force text,
  starting_position_en text,
  starting_position_ar text,
  execution_steps_en text[] not null default '{}',
  execution_steps_ar text[] not null default '{}',
  breathing_en text,
  breathing_ar text,
  common_mistakes_en text[] not null default '{}',
  common_mistakes_ar text[] not null default '{}',
  safety_en text,
  safety_ar text,
  recommended_sets smallint,
  recommended_reps_min smallint,
  recommended_reps_max smallint,
  rest_seconds smallint,
  animation_key text,
  video_url text,
  is_published boolean not null default false,
  search tsvector generated always as (
    to_tsvector('simple',
      coalesce(name_en,'') || ' ' || coalesce(name_ar,'') || ' ' ||
      coalesce(description_en,'') || ' ' || coalesce(description_ar,''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exercises_slug_fmt check (slug ~ '^[a-z0-9-]{2,80}$'),
  constraint exercises_difficulty
    check (difficulty in ('beginner','intermediate','advanced')),
  constraint exercises_mechanics
    check (mechanics is null or mechanics in ('compound','isolation')),
  constraint exercises_force
    check (force is null or force in ('push','pull','static')),
  constraint exercises_sets check (recommended_sets is null or recommended_sets between 1 and 20),
  constraint exercises_reps check (
    (recommended_reps_min is null and recommended_reps_max is null)
    or (recommended_reps_min between 1 and 100 and recommended_reps_max between 1 and 100
        and recommended_reps_max >= recommended_reps_min)),
  constraint exercises_rest
    check (rest_seconds is null or rest_seconds between 0 and 900),
  constraint exercises_equipment_len
    check (array_length(equipment, 1) is null or array_length(equipment, 1) <= 10),
  constraint exercises_steps_len check (
    (array_length(execution_steps_en, 1) is null or array_length(execution_steps_en, 1) <= 30)
    and (array_length(execution_steps_ar, 1) is null or array_length(execution_steps_ar, 1) <= 30)),
  constraint exercises_animation_key_len
    check (animation_key is null or char_length(animation_key) between 1 and 120)
);

comment on table public.exercises is
  'Shared exercise catalog. Bilingual. animation_key points at a bundled asset, not a URL.';

create table if not exists public.exercise_muscles (
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  muscle_id text not null references public.muscles(id) on delete restrict,
  role text not null,
  primary key (exercise_id, muscle_id),
  constraint exercise_muscles_role check (role in ('primary','secondary','stabilizer'))
);

comment on table public.exercise_muscles is
  'Drives 3D muscle activation highlighting: primary, secondary, stabilizer.';

create table if not exists public.foods (
  id uuid primary key default gen_random_uuid(),
  name_en text not null,
  name_ar text,
  brand text,
  barcode text,
  serving_label_en text,
  serving_label_ar text,
  serving_grams numeric(7,1),
  kcal_per_100g numeric(7,1) not null,
  protein_g_per_100g numeric(6,1) not null default 0,
  carbs_g_per_100g numeric(6,1) not null default 0,
  fat_g_per_100g numeric(6,1) not null default 0,
  fiber_g_per_100g numeric(6,1),
  sugar_g_per_100g numeric(6,1),
  sodium_mg_per_100g numeric(8,1),
  source text not null default 'manual',
  is_verified boolean not null default false,
  created_by uuid references auth.users(id) on delete cascade,
  search tsvector generated always as (
    to_tsvector('simple',
      coalesce(name_en,'') || ' ' || coalesce(name_ar,'') || ' ' || coalesce(brand,''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint foods_source
    check (source in ('usda','openfoodfacts','manual','ai','user')),
  constraint foods_kcal check (kcal_per_100g between 0 and 1000),
  constraint foods_protein check (protein_g_per_100g between 0 and 100),
  constraint foods_carbs check (carbs_g_per_100g between 0 and 100),
  constraint foods_fat check (fat_g_per_100g between 0 and 100),
  constraint foods_name_len check (char_length(name_en) between 1 and 160),
  constraint foods_serving check (serving_grams is null or serving_grams between 0 and 5000)
);

comment on table public.foods is
  'Shared food rows have created_by = NULL. A user''s own rows have created_by = their id and are visible only to them.';

create index if not exists muscles_group_idx on public.muscles (muscle_group_id);
create index if not exists exercises_group_idx on public.exercises (primary_muscle_group_id);
create index if not exists exercises_search_idx on public.exercises using gin (search);
create index if not exists exercise_muscles_muscle_idx on public.exercise_muscles (muscle_id);
create index if not exists foods_search_idx on public.foods using gin (search);
create index if not exists foods_barcode_idx on public.foods (barcode);
create index if not exists foods_created_by_idx on public.foods (created_by);

alter table public.muscle_groups enable row level security;
alter table public.muscles enable row level security;
alter table public.exercises enable row level security;
alter table public.exercise_muscles enable row level security;
alter table public.foods enable row level security;

create trigger foods_sync_touch before insert or update on public.foods
  for each row execute function app.sync_touch();

-- Trigram indexes for Arabic and English name search. Created only when the
-- extension is present, and qualified with wherever it lives (Supabase puts it
-- in the extensions schema).
do $$
declare
  ext_schema text;
begin
  select n.nspname into ext_schema
  from pg_extension e
  join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'pg_trgm';

  if ext_schema is null then
    raise notice 'pg_trgm not installed; skipping trigram indexes.';
    return;
  end if;

  execute format(
    'create index if not exists exercises_name_ar_trgm_idx on public.exercises using gin (name_ar %I.gin_trgm_ops)',
    ext_schema);
  execute format(
    'create index if not exists exercises_name_en_trgm_idx on public.exercises using gin (name_en %I.gin_trgm_ops)',
    ext_schema);
  execute format(
    'create index if not exists foods_name_ar_trgm_idx on public.foods using gin (name_ar %I.gin_trgm_ops)',
    ext_schema);
  execute format(
    'create index if not exists foods_name_en_trgm_idx on public.foods using gin (name_en %I.gin_trgm_ops)',
    ext_schema);
end;
$$;
