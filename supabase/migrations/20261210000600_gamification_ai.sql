-- 0006: achievements, XP ledger, AI coach threads and messages.

create table if not exists public.achievements (
  id text primary key,
  name_en text not null,
  name_ar text not null,
  description_en text,
  description_ar text,
  icon text,
  criteria jsonb not null default '{}'::jsonb,
  xp integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint achievements_id_slug check (id ~ '^[a-z0-9_]{2,60}$'),
  constraint achievements_xp check (xp between 0 and 10000),
  constraint achievements_criteria_object check (jsonb_typeof(criteria) = 'object')
);

create table if not exists public.user_achievements (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  progress jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  primary key (user_id, achievement_id),
  constraint user_achievements_progress_object check (jsonb_typeof(progress) = 'object')
);

create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,
  xp integer not null,
  source_table text,
  source_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint xp_events_kind
    check (kind in ('workout_completed','streak','achievement','challenge','manual')),
  constraint xp_events_xp check (xp between -10000 and 10000),
  -- One award per source row, so a retried offline push cannot double-count.
  constraint xp_events_unique_source unique (user_id, kind, source_table, source_id)
);

comment on table public.xp_events is
  'Append-only XP ledger. Level and total are computed from it, never stored twice.';

create table if not exists public.ai_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text,
  provider text,
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint ai_threads_title_len check (title is null or char_length(title) <= 120)
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  thread_id uuid not null references public.ai_threads(id) on delete cascade,
  role text not null,
  content text not null,
  provider text,
  model text,
  token_count integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  client_updated_at timestamptz,
  rev integer not null default 1,
  constraint ai_messages_role check (role in ('user','assistant','system')),
  constraint ai_messages_content_len check (char_length(content) between 1 and 20000)
);

comment on table public.ai_messages is
  'Only what the coach said and what the user asked. Provider API keys never reach this table.';

create index if not exists user_achievements_user_updated_idx on public.user_achievements (user_id, updated_at);
create index if not exists xp_events_user_updated_idx on public.xp_events (user_id, updated_at);
create index if not exists xp_events_user_created_idx on public.xp_events (user_id, created_at desc);
create index if not exists ai_threads_user_updated_idx on public.ai_threads (user_id, updated_at);
create index if not exists ai_messages_user_updated_idx on public.ai_messages (user_id, updated_at);
create index if not exists ai_messages_thread_idx on public.ai_messages (thread_id, created_at);

alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.xp_events enable row level security;
alter table public.ai_threads enable row level security;
alter table public.ai_messages enable row level security;

create trigger user_achievements_sync_touch before insert or update on public.user_achievements
  for each row execute function app.sync_touch();
create trigger user_achievements_owner_immutable before update on public.user_achievements
  for each row execute function app.forbid_owner_change();
create trigger xp_events_sync_touch before insert or update on public.xp_events
  for each row execute function app.sync_touch();
create trigger xp_events_owner_immutable before update on public.xp_events
  for each row execute function app.forbid_owner_change();
create trigger ai_threads_sync_touch before insert or update on public.ai_threads
  for each row execute function app.sync_touch();
create trigger ai_threads_owner_immutable before update on public.ai_threads
  for each row execute function app.forbid_owner_change();
create trigger ai_messages_sync_touch before insert or update on public.ai_messages
  for each row execute function app.sync_touch();
create trigger ai_messages_owner_immutable before update on public.ai_messages
  for each row execute function app.forbid_owner_change();
create trigger ai_messages_parent_owner
  before insert or update of user_id, thread_id on public.ai_messages
  for each row execute function app.enforce_parent_owner('ai_threads', 'thread_id');
