# Gym app backend: schema, auth, permissions, offline sync

Status: designed and tested on a local Postgres 16 instance. Not applied to a
Supabase project yet, because no project exists. Every claim below about the
schema and the policies is covered by a test that ran (see "Test evidence").

Nothing here touches app source. The app workstream owns the client; this
directory owns the database, the policies and the two server functions.

## 1. Free-tier limits this design works inside

Checked on 10 Dec 2026 against supabase.com/pricing,
/docs/guides/platform/billing-on-supabase, /docs/guides/auth/rate-limits,
/docs/guides/storage/uploads/file-limits and /docs/guides/platform/backups.

| Limit (Free plan) | Value | How the design answers it |
| --- | --- | --- |
| Database size | 500 MB per project | Photos never enter the database. A 90 minute session with 25 sets is about 6 KB, so a year of 5 sessions a week is roughly 1.5 MB. The database is not the binding limit; storage and egress are. |
| File storage | 1 GB for the whole project | Client downscales before upload (long edge 1080 px, JPEG q0.8, about 250 KB). A trigger caps each user at 50 MB and the project at 800 MB, so one account cannot exhaust the project. |
| Egress | 5 GB/month | Photos are served as signed URLs and cached on the device. 5 GB is about 20,000 photo views a month. Catalog and sync payloads are text and tiny. |
| Cached egress | 5 GB/month | Not relied on: no CDN assumptions. |
| Image transformations | Not included on Free | No `?width=` transforms anywhere. The client resizes before upload and generates its own thumbnails. |
| Monthly active users | 50,000 | Not a constraint here. |
| Projects | 2 per organization | One for production, one for development. No separate staging project is needed beyond that. |
| Project pause | Paused after 1 week with no activity | A daily-use app keeps it awake. If it pauses, the app must show "server asleep, your data is on this device" and retry, never discard local data. That is exactly what offline-first gives us. |
| Automatic backups | Not included | Backup is the export RPC plus a nightly `pg_dump` GitHub Action (`ops/backup.yml`). |
| Point-in-time recovery | Paid add-on | Not available. Accepted risk, mitigated by nightly dumps. |
| Auth emails | 2 per hour per project with the built-in sender | Confirmation and password reset share that budget. Either turn email confirmation off (single-user app) or attach a free custom SMTP (Brevo free tier, no card). |
| Storage upload size | 50 MB per file (Free) | Bucket limits are set far below: 5 MB photos, 1 MB avatars. |
| Edge Function invocations | 500,000/month | Two functions, called rarely. |
| Realtime | 2,000,000 messages, 200 peak connections | Sync does not depend on Realtime. It is pull-based, so Realtime outages or limits cannot block logging a workout. |
| API requests | Unlimited | The sync pull is one RPC call per cycle, not one call per table. |
| Log retention | 1 day | No server-side observability budget. The client keeps its own error log locally. |

## 2. Keys: what is safe in the client and what is not

The app ships a web bundle (installable PWA, wrapped to APK), so assume every
byte in it is public.

Client-safe:
- `VITE_SUPABASE_URL`: the project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: `sb_publishable_...`. Safe by design; it only
  reaches what RLS allows. (The legacy `anon` JWT is the same thing and stays
  usable until Supabase retires it in early 2027.)

Never in the client, not for a minute:
- `sb_secret_...` and the legacy `service_role` JWT. They bypass every RLS
  policy. Supabase also rejects them from a browser by matching the User-Agent.
- The database password and the JWT signing secret.
- The AI provider key. Today the app takes the user's own Gemini or OpenRouter
  key and keeps it on the device. That stays. If we later proxy AI calls
  through an Edge Function, the key becomes a function secret and never enters
  the bundle.

`ops/check-no-secrets.sh` fails a build that contains a secret-shaped key or the
string `service_role`. Run it in CI and as a pre-commit hook.

## 3. Authentication

Configured in the dashboard (no `config.toml`, so nothing here can drift from
the CLI's own schema):

- Email and password, minimum length 10. This is the primary path and needs no
  third-party account.
- Google sign-in: free, needs a Google Cloud OAuth client. Redirect flow
  (PKCE), which works in a browser and in the Android wrapper.
- Apple sign-in: **blocked at zero budget.** Configuring the provider needs an
  Apple Developer Program membership at 99 USD/year. The code path can exist,
  but the provider cannot be turned on. iOS itself is blocked for the same
  reason.
- Passkeys (Face ID / fingerprint): Supabase supports them, marked experimental
  and needing `@supabase/supabase-js` 2.105 or newer. Good free way to add a
  biometric unlock later; not part of the first release.
- MFA (TOTP): available free. Optional, off by default.

The app never trusts a client-supplied user id. `auth.uid()` comes from the
verified JWT, every owner column defaults to it, and a trigger rejects any
attempt to change it.

## 4. Schema

Twenty-six tables (one of them the single-row `sync_epoch`) and seven views.
Owner column is `user_id` everywhere except
`profiles` and `onboarding_answers`, where the primary key is the user id.

Identity and onboarding
- `profiles`: name, birth date, gender, height, weight, units, locale (`ar` or
  `en`), timezone, avatar path, onboarding completion, deletion request.
- `onboarding_answers`: experience, goal, gym or home, equipment, weekly
  frequency, session length, target muscles, diet preferences, activity level,
  injuries, free-form notes, plus a JSONB `extra` so new questions do not need a
  migration.
- `privacy_settings`: social switches, analytics opt-in, AI history switch,
  health-data consent.
- `consent_events`: append-only trail of what was agreed and when, with a policy
  version.

Catalog (shared, read-only for users)
- `muscle_groups`, `muscles`: bilingual names, Latin name, function, origin and
  insertion, movements, which side of the body they are visible from.
- `exercises`: bilingual name, description, start position, numbered steps,
  breathing, common mistakes, safety, sets and reps guidance, rest, equipment,
  difficulty, mechanics, force, `animation_key` (a bundled asset, not a URL),
  generated `search` vector for Arabic and English.
- `exercise_muscles`: primary / secondary / stabilizer per exercise. This is what
  drives the 3D activation colours.
- `foods`: bilingual name, brand, barcode, per-100 g macros, source, and
  `created_by`. Shared rows have `created_by` null and are visible to everyone;
  a user's own rows are visible only to them.

Training
- `workouts`: name, goal, template flag, source (user, ai, plan), archive.
- `workout_exercises`: position, target sets and reps, target weight, rest,
  superset group. Unique on (workout, position).
- `scheduled_workouts`: the weekly planner. Unique on (user, workout, date).
- `workout_sessions`: start, end, duration, `local_date` (the user's calendar
  day at the gym, so a 1 a.m. session counts for the right day), RPE, mood.
- `session_sets`: exercise, set index, reps, weight, RPE, warmup flag. Unique on
  (session, exercise, set index, warmup). That natural key is what makes a
  retried offline push a no-op instead of a duplicate.

Progress
- `body_measurements`: weight, self-reported body fat, seven girths. One row per
  day.
- `progress_photos`: metadata only. Bytes live in the private bucket under
  `<user_id>/...`.
- `nutrition_targets`: versioned by `effective_from`, so history keeps the target
  that was active at the time.
- `meal_logs`: macros copied at log time plus `food_name_snapshot`, so editing a
  food row never rewrites what the user ate.
- `water_logs`.
- `recovery_entries`: sleep, resting heart rate, HRV, soreness, fatigue, stress,
  steps, source (manual, Apple Health, Health Connect, wearable). Unique per
  user, day and source.

Motivation and AI
- `achievements` (catalog) and `user_achievements`.
- `xp_events`: append-only ledger, unique per (user, kind, source table, source
  row) so a retry cannot award twice. Level is computed, never stored.
- `ai_threads`, `ai_messages`: the coach conversation. Provider and model are
  recorded per message so an AI answer is always attributable. No keys, ever.

Views (all `security_invoker`, so the caller's RLS applies)
- `v_exercise_details`: exercise plus its muscle roles as JSON.
- `v_personal_records`: best weight and an Epley 1RM estimate per exercise.
- `v_weekly_volume`: volume per muscle group per week.
- `v_training_streak`: consecutive training days.
- `v_daily_nutrition`, `v_daily_water`, `v_user_level`.

Every user-owned table carries `created_at`, `updated_at`, `rev`,
`client_updated_at` and (where deletion is meaningful) `deleted_at`. The server
sets `updated_at` from `clock_timestamp()` on every write; a client value is
stored in `client_updated_at` for display only and never decides an order.

## 5. Permissions

RLS is on for every table from the moment it is created, so a missing policy
fails closed (zero rows) instead of leaking.

- User tables: four policies each, select / insert / update / delete, all
  `to authenticated` and all comparing `(select auth.uid())` with the owner
  column. The subselect makes Postgres evaluate the id once per statement
  instead of once per row.
- `consent_events` and `xp_events`: select and insert only. No update or delete
  policy exists, so an audit trail cannot be rewritten by the app.
- Catalog tables: `select` for signed-in users, and no write policy at all.
  Writes happen in migrations or with the secret key.
- `foods`: read where `created_by is null or created_by = auth.uid()`; write
  only own rows.
- Storage: private buckets. Paths are `<user_id>/<file>`, and every policy checks
  `(storage.foldername(name))[1] = auth.uid()::text`. A user cannot write into
  another user's folder even with a valid session.
- Views are `security_invoker`. Without that flag a view runs as its owner and
  hands one user another user's rows; the tests check this.
- `anon` is revoked from every table and every function. Unauthenticated requests
  get permission errors, not empty results.
- Functions that are not part of the app surface (`purge_tombstones`,
  `purge_due_deletions`, `due_deletions`) are revoked from `public` and granted
  only to `service_role`.

Child rows are tied to their parent by a trigger, not just by a foreign key: a
set cannot be attached to another user's session, and an AI message cannot be
attached to another user's thread. The check runs as definer so the rejection is
an explicit "owner does not match", not a confusing "parent missing".

## 6. Input validation

Server-side, in the database, because the client can be modified:
- Range checks on every numeric: height 50 to 260 cm, weight 20 to 400 kg, RPE 1
  to 10, reps 0 to 500, sleep 0 to 24 h, and so on.
- Enum-like columns use `check ... in (...)`, so a typo in a request is rejected
  rather than stored.
- Length caps on every text field, including notes.
- JSONB columns are checked with `jsonb_typeof`.
- Unique keys where a duplicate would be a data error: one measurement per day,
  one target per day, one set per (session, exercise, index, warmup), one XP
  award per source row.
- `user_id` cannot be changed after insert; `created_at` cannot be overwritten.

The client should still validate for good error messages, but nothing depends on
it.

## 7. Offline-first sync

The app must log a workout with the phone in airplane mode, in a basement gym,
and end up correct when the network returns.

### What the client stores locally

IndexedDB, one object store per server table plus:

- `outbox`: pending mutations, one row each: `{seq, table, op, row_id, payload,
  attempts, next_attempt_at, created_at}`.
- `meta`: `last_pulled_at` per table, `epoch`, `schema_version`, `user_id`,
  `server_clock_offset`.
- `blobs`: photo files waiting for upload.

The UI reads only from IndexedDB. It never waits for a network round trip to
show a logged set.

### What it pushes

Every write goes local first, then into the outbox. Flush order follows
dependencies: `profiles`, `onboarding_answers`, `privacy_settings`, `workouts`,
`workout_exercises`, `scheduled_workouts`, `workout_sessions`, `session_sets`,
then measurements, photos, nutrition, recovery, achievements, AI.

- Push is an upsert keyed on `id` (`on_conflict=id`,
  `Prefer: resolution=merge-duplicates`), so a retry after a dropped connection
  is safe.
- Deletes are tombstones (`PATCH {deleted_at}`), not `DELETE`, so other devices
  learn about them. Photo files are the exception: the Storage API delete is
  called, then the row is tombstoned.
- A `23505` on `session_sets` means another device already logged that set. The
  client treats it as success.
- Backoff 2 s, 5 s, 15 s, 1 m, 5 m with jitter. After 10 failures the entry stays
  in the outbox and the UI shows "N changes not synced" rather than silently
  dropping it.

### What it pulls

One call: `rpc('sync_pull', { p_since: cursor, p_limit: 500 })` returns every
table this user owns, changed since the cursor, tombstones included.

- Cursor per table = the maximum `updated_at` received, re-queried with a 10
  second overlap to catch rows committed slightly out of order. Rows are
  deduplicated by `id`, so the overlap costs nothing.
- If any table comes back with exactly 500 rows, pull again with that table's
  maximum `updated_at` before moving on.
- If the returned `epoch` differs from the stored one, the client wipes its
  mirrors (keeping the outbox) and pulls from `epoch`.
- If the returned `schema_version` differs, the client shows an update prompt
  instead of writing rows it does not understand.

### How conflicts resolve

Two cases, because the data is two different shapes:

1. Append-only facts (sets, meals, water, measurements, recovery, photos, XP).
   Each row has a client-generated UUID. Two devices logging the same set
   produce one row thanks to the natural key; anything else is a union. No
   conflict to resolve.
2. Editable documents (profile, onboarding answers, workouts and their
   exercises, nutrition targets, privacy settings). Last write wins, decided by
   the server's `updated_at`, never by a device clock. A stale device that
   overwrites a newer edit is possible and is accepted for a single-user app.
   Where the client wants to be careful, it sends the `rev` it last saw as a
   filter (`?rev=eq.7`); zero rows updated means "someone else changed this",
   and the app pulls that row and asks before overwriting.

Known limit, stated plainly: a device that has been offline for weeks, holding
an edit to a row another device deleted, can resurrect that row. The tombstone
purge keeps deleted rows for 180 days, which bounds the window. A workout is
small; resurrecting one is a minor annoyance, not a data-loss event.

### Offline workout logging

- Tapping "start" writes the session locally with `started_at` from the device
  and `local_date` from the user's timezone, so a session after midnight lands on
  the day the user thinks it belongs to.
- Each set is written on tap. The rest timer runs on monotonic time
  (`performance.now`), so a clock change or a locked screen does not corrupt it.
- If the app is killed mid-session, launch restores the `in_progress` session
  from IndexedDB and offers to resume or finish.
- Sync runs on: app start, `online` event, returning to the foreground, and every
  60 seconds while online.
- Photos queue in `blobs` (cap 5 pending, oldest first) and upload when the
  network returns; the metadata row is written after the upload succeeds.

### Auth while offline

The session lives in IndexedDB. If the access token expires while offline, local
logging keeps working; sync resumes after the refresh succeeds. A failed refresh
does not delete local data.

## 8. Storage and quotas

Two private buckets: `progress-photos` (5 MB per file) and `avatars` (1 MB per
file). MIME types limited to JPEG, PNG and WebP. The app downscales before
upload because the Free plan has no image transformations.

A trigger on `storage.objects` enforces 50 MB per user and 800 MB for the
project, and raises `storage_quota_exceeded` before the upload lands. If a future
platform change blocks that trigger, the migration reports it and the client
enforces the same caps; the migration does not fail.

## 9. Account deletion

Two steps, and both are recorded:

1. The app calls `request_account_deletion(grace_days)` (0 to 30). The profile is
   marked, and `cancel_account_deletion()` undoes it.
2. The app calls the `delete-account` Edge Function with the user's own access
   token. The function lists and removes the user's files in both buckets, then
   deletes the auth user. Every table row references `auth.users` with
   `ON DELETE CASCADE`, so the database cleans itself in one step.

The function takes the identity from the token and ignores any user id in the
body, so a caller cannot delete someone else's account.

If the app never reaches step 2, `app.purge_due_deletions()` (service role only,
scheduled nightly) removes accounts still marked after 7 days. That backstop
clears the rows; the files are left for the function or a bucket sweep, because
only the Storage API deletes bytes.

Why a function instead of a single SQL call: deleting rows from `storage.objects`
directly does not delete the stored bytes, so a pure-SQL deletion would leave
photo files behind, counting against the 1 GB.

## 10. Data export

`rpc('export_my_data')` returns one JSON document: profile, onboarding answers,
privacy settings, consent trail, every workout and session and set, measurements,
photo metadata with storage paths, nutrition, recovery, achievements, XP, AI
threads, and the user's own food rows. It runs as the caller, so it can only
return their rows, and it is unavailable to `anon`.

The client writes it to a file and offers the share sheet. Photos are referenced
by path; the app downloads them with the same session and adds them to the
export. Above roughly 20 MB the client should zip it, which the app can do
locally without a server.

## 11. Backups

Free has no automatic backups and no point-in-time recovery, so:

- Nightly `pg_dump` from a GitHub Actions workflow (`ops/backup.yml`), kept as a
  build artifact for 90 days. Needs one repository secret with the session
  pooler connection string. About two minutes a day, inside the free 2,000
  minutes.
- `export_my_data` as the user-facing copy that does not depend on GitHub.
- Restore into a fresh project, then point the app at it. Restoring over live
  data is not supported and should not be attempted.

## 12. Privacy controls

- Nothing social is on by default: `profile_visibility = 'private'`,
  `allow_social`, `leaderboard_opt_in`, `share_workout_summaries` all false.
- Health data (heart rate, HRV, sleep, steps) is only stored when
  `health_data_consent` is true, and the row carries the timestamp of consent.
- `ai_history_enabled` can be turned off, and the client then keeps the
  conversation on the device only.
- `analytics_opt_in` is false by default. There is no third-party analytics in
  this design, so the switch only matters if one is added later.
- The app collects no advertising identifiers and no contacts.

## 13. What has to happen to go live

In order, all of it doable from a browser:

1. Create the Supabase account and one project (region: Frankfurt is the closest
   to Egypt). No card is asked for on the Free plan.
2. Open the SQL editor and run the eleven files in `migrations/` in filename
   order. Each file is a single paste. They are idempotent enough to re-run on a
   fresh project; on a project with data, run each one once.
3. Copy the project URL and the `sb_publishable_...` key into the app's `.env`
   (see `.env.example`).
4. Authentication settings: email provider on, minimum password length 10,
   Site URL and redirect URLs set to the app's address. Email confirmation is a
   decision, not a default (see below).
5. Google sign-in: create a free OAuth client in Google Cloud, paste the client
   id and secret into the provider settings. About ten minutes.
6. Deploy the function: `supabase functions deploy delete-account`. The secret
   key is injected by the platform; do not add it anywhere else.
7. Optional: attach a free custom SMTP (Brevo, 300 emails a day, no card) if
   email confirmation stays on.
8. Optional: paste `ops/backup.yml` into `.github/workflows/` and add the
   `SUPABASE_DB_URL` secret.

## 14. Decisions needed from him

1. Email confirmation on or off. On is safer but the built-in sender allows 2
   emails an hour for the whole project, so a couple of signups in an hour can
   lock out a password reset. Off is reasonable for his own app on his own
   project.
2. Grace period before an account is really deleted: immediate, or 7 days (the
   default in the schema).
3. Whether guest use before signup is wanted. It changes the onboarding flow and
   the first sync, so it is better decided now than retrofitted.
4. Google sign-in now, or email only for the first build.

## 15. Blocked, and what is not verified

- **No project exists**, so nothing has been applied to real Supabase. The
  migrations and policies were tested against a local Postgres 16 with stubs for
  the `auth` and `storage` schemas. Supabase-specific behaviour that the local
  run cannot prove: the `storage.objects` trigger creating successfully (the
  migration reports rather than fails if it cannot), pg_cron scheduling, real
  JWT issuance, and the Edge Function runtime.
- **Apple sign-in** needs a 99 USD/year Apple Developer membership. Not
  configurable at zero budget.
- **Email rate limit** of 2 per hour on the built-in sender is a hard constraint
  until a custom SMTP is attached.
- **1 GB of storage is project-wide**, not per user. Fine for him and a handful
  of friends; it would not survive a public launch with photo uploads. The 50 MB
  per-user cap makes the failure mode graceful instead of silent.
- **Backups on the Free plan do not exist**; the nightly dump is the only copy
  besides the device.

## 16. Test evidence

`test/run_local_test.py` creates a throwaway Postgres 16 cluster, applies the
stubs, applies all eleven migrations in order, seeds two users, then runs 29
checks. Last run: 30/30 passed, against 26 tables, 7 views, 90 policies,
42 triggers, 106 check constraints and 74 indexes.

The checks cover: profiles created on signup; a second user reading, inserting,
updating or deleting another user's rows (all blocked); `user_id` immutability;
catalog read versus write; private food rows; a child row attached to another
user's parent (rejected); a retried set (rejected as duplicate, not doubled); a
retried XP award; the consent log refusing an update; storage path isolation in
both directions; the per-user quota; `sync_pull` returning only the caller's rows
and including tombstones; `export_my_data` ownership and its unavailability to
`anon`; views respecting RLS; deletion request and cancel; maintenance functions
refusing app users; tombstone purge; `anon` getting permission errors; and the
full cascade when the auth user is deleted.

Run it with:

```
pip install pgserver
python3 supabase/test/run_local_test.py
```

It needs a local `psql`. It never contacts Supabase.
