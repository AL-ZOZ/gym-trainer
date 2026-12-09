-- 0005: body measurements, progress photos, nutrition, recovery.

create table if not exists public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(5,1),
  body_fat_pct numeric(4,1),
  chest_cm numeric(5,1),
  waist_cm numeric(5,1),
  hips_cm numeric(5,1),
  arm_cm numeric(5,1),
  thigh_cm numeric(5,1),
  calf_cm numeric(5,1),
  neck_cm numeric(5,1),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint body_measurements_weight
    check (weight_kg is null or weight_kg between 20 and 400),
  constraint body_measurements_bf
    check (body_fat_pct is null or body_fat_pct between 1 and 70),
  constraint body_measurements_girth check (
    (chest_cm is null or chest_cm between 20 and 250)
    and (waist_cm is null or waist_cm between 20 and 250)
    and (hips_cm is null or hips_cm between 20 and 250)
    and (arm_cm is null or arm_cm between 10 and 100)
    and (thigh_cm is null or thigh_cm between 15 and 150)
    and (calf_cm is null or calf_cm between 10 and 100)
    and (neck_cm is null or neck_cm between 15 and 100)),
  constraint body_measurements_notes_len
    check (notes is null or char_length(notes) <= 1000),
  constraint body_measurements_one_per_day unique (user_id, measured_on)
);

comment on column public.body_measurements.body_fat_pct is
  'Self-reported or device estimate. The app must not present it as a measured value.';

create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  taken_on date not null default current_date,
  storage_path text not null,
  pose text not null default 'front',
  weight_kg numeric(5,1),
  byte_size integer,
  width integer,
  height integer,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint progress_photos_pose check (pose in ('front','side','back','other')),
  constraint progress_photos_path_len check (char_length(storage_path) between 3 and 256),
  constraint progress_photos_path_prefix check (storage_path like 'progress-photos/%'),
  constraint progress_photos_bytes
    check (byte_size is null or byte_size between 1 and 5242880),
  constraint progress_photos_unique unique (user_id, storage_path)
);

comment on table public.progress_photos is
  'Metadata only. The image bytes live in the private storage bucket progress-photos under <user_id>/...';

create table if not exists public.nutrition_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  effective_from date not null default current_date,
  kcal integer not null,
  protein_g numeric(6,1) not null default 0,
  carbs_g numeric(6,1) not null default 0,
  fat_g numeric(6,1) not null default 0,
  water_ml integer,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint nutrition_targets_kcal check (kcal between 500 and 8000),
  constraint nutrition_targets_macros check (
    protein_g between 0 and 500 and carbs_g between 0 and 1200 and fat_g between 0 and 400),
  constraint nutrition_targets_water
    check (water_ml is null or water_ml between 0 and 10000),
  constraint nutrition_targets_unique unique (user_id, effective_from)
);

comment on table public.nutrition_targets is
  'Versioned by effective_from. The active target is the newest row with effective_from <= today.';

create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  logged_on date not null default current_date,
  meal text not null default 'snack',
  food_id uuid references public.foods(id) on delete set null,
  food_name_snapshot text not null,
  quantity_g numeric(7,1),
  kcal numeric(7,1) not null,
  protein_g numeric(6,1) not null default 0,
  carbs_g numeric(6,1) not null default 0,
  fat_g numeric(6,1) not null default 0,
  fiber_g numeric(6,1),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint meal_logs_meal check (meal in ('breakfast','lunch','dinner','snack')),
  constraint meal_logs_name_len check (char_length(food_name_snapshot) between 1 and 160),
  constraint meal_logs_qty check (quantity_g is null or quantity_g between 0 and 5000),
  constraint meal_logs_kcal check (kcal between 0 and 5000),
  constraint meal_logs_macros check (
    protein_g between 0 and 500 and carbs_g between 0 and 1000 and fat_g between 0 and 500),
  constraint meal_logs_notes_len check (notes is null or char_length(notes) <= 500)
);

comment on column public.meal_logs.food_name_snapshot is
  'Copied at log time so editing a food row never rewrites history.';

create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  logged_on date not null default current_date,
  ml integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint water_logs_ml check (ml between 1 and 5000)
);

create table if not exists public.recovery_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entry_date date not null default current_date,
  sleep_hours numeric(4,1),
  sleep_quality smallint,
  resting_hr smallint,
  hrv_ms smallint,
  soreness smallint,
  fatigue smallint,
  stress smallint,
  steps integer,
  source text not null default 'manual',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint recovery_sleep_hours check (sleep_hours is null or sleep_hours between 0 and 24),
  constraint recovery_quality check (sleep_quality is null or sleep_quality between 1 and 5),
  constraint recovery_hr check (resting_hr is null or resting_hr between 30 and 220),
  constraint recovery_hrv check (hrv_ms is null or hrv_ms between 0 and 300),
  constraint recovery_soreness check (soreness is null or soreness between 1 and 5),
  constraint recovery_fatigue check (fatigue is null or fatigue between 1 and 5),
  constraint recovery_stress check (stress is null or stress between 1 and 5),
  constraint recovery_steps check (steps is null or steps between 0 and 200000),
  constraint recovery_source
    check (source in ('manual','apple_health','health_connect','wearable')),
  constraint recovery_unique unique (user_id, entry_date, source)
);

create index if not exists body_measurements_user_updated_idx on public.body_measurements (user_id, updated_at);
create index if not exists body_measurements_date_idx on public.body_measurements (user_id, measured_on desc);
create index if not exists progress_photos_user_updated_idx on public.progress_photos (user_id, updated_at);
create index if not exists progress_photos_date_idx on public.progress_photos (user_id, taken_on desc);
create index if not exists nutrition_targets_user_updated_idx on public.nutrition_targets (user_id, updated_at);
create index if not exists meal_logs_user_updated_idx on public.meal_logs (user_id, updated_at);
create index if not exists meal_logs_day_idx on public.meal_logs (user_id, logged_on desc);
create index if not exists water_logs_user_updated_idx on public.water_logs (user_id, updated_at);
create index if not exists water_logs_day_idx on public.water_logs (user_id, logged_on desc);
create index if not exists recovery_entries_user_updated_idx on public.recovery_entries (user_id, updated_at);
create index if not exists recovery_entries_day_idx on public.recovery_entries (user_id, entry_date desc);

alter table public.body_measurements enable row level security;
alter table public.progress_photos enable row level security;
alter table public.nutrition_targets enable row level security;
alter table public.meal_logs enable row level security;
alter table public.water_logs enable row level security;
alter table public.recovery_entries enable row level security;

create trigger body_measurements_sync_touch before insert or update on public.body_measurements
  for each row execute function app.sync_touch();
create trigger body_measurements_owner_immutable before update on public.body_measurements
  for each row execute function app.forbid_owner_change();
create trigger progress_photos_sync_touch before insert or update on public.progress_photos
  for each row execute function app.sync_touch();
create trigger progress_photos_owner_immutable before update on public.progress_photos
  for each row execute function app.forbid_owner_change();
create trigger nutrition_targets_sync_touch before insert or update on public.nutrition_targets
  for each row execute function app.sync_touch();
create trigger nutrition_targets_owner_immutable before update on public.nutrition_targets
  for each row execute function app.forbid_owner_change();
create trigger meal_logs_sync_touch before insert or update on public.meal_logs
  for each row execute function app.sync_touch();
create trigger meal_logs_owner_immutable before update on public.meal_logs
  for each row execute function app.forbid_owner_change();
create trigger water_logs_sync_touch before insert or update on public.water_logs
  for each row execute function app.sync_touch();
create trigger water_logs_owner_immutable before update on public.water_logs
  for each row execute function app.forbid_owner_change();
create trigger recovery_entries_sync_touch before insert or update on public.recovery_entries
  for each row execute function app.sync_touch();
create trigger recovery_entries_owner_immutable before update on public.recovery_entries
  for each row execute function app.forbid_owner_change();
