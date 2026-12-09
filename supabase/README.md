# Gym app backend (Supabase, free tier)

SQL migrations, RLS policies, one Edge Function and the design document for the
gym app backend. No app source lives here.

**Live:** project `gym-trainer`, ref `fnhnkvrfbuttsrcpveik`, region Europe
(Ireland), Free plan. Twelve migrations applied, auth configured, the
delete-account function deployed, and RLS proven from outside with two throwaway
users (deleted afterwards). See sections 15 and 16 of the design document.

- **Design, limits, sync protocol, decisions:** [docs/BACKEND.md](docs/BACKEND.md)
- **Migrations:** `migrations/`, applied in filename order.
- **Delete-account function:** `functions/delete-account/index.ts`
- **Ops:** `ops/backup.yml` (nightly pg_dump), `ops/check-no-secrets.sh`
- **Tests:** `test/run_local_test.py` (local Postgres, no Supabase needed)

## Apply to a project

Already done on the live project. To repeat it on a fresh one:

1. Supabase dashboard, SQL editor, run each file in `migrations/` in order. The
   editor role cannot create roles, so there is no psql route.
2. Put the project URL and the `sb_publishable_...` key in the app's `.env`
   (see `.env.example`).
3. Deploy `functions/delete-account` (dashboard: Edge Functions, Via Editor,
   paste `index.ts`; or `supabase functions deploy delete-account`).
4. Authentication: email provider on, minimum password length 10, email
   confirmation on, anonymous sign-ins on, Site URL and redirect URLs.

Still to do on the live project: replace the localhost Site URL and redirect
entries with the app's real address, and set `ALLOWED_ORIGIN` on the function.
Full step list with the reasoning: section 13 of the design document.

## Keys

Client-safe: the project URL and the publishable key (`sb_publishable_...`).
Never in the client: `sb_secret_...`, the legacy `service_role` JWT, the
database password, any AI provider key.

`bash ops/check-no-secrets.sh` fails on a secret-shaped key in the tree.

## Test

```
pip install pgserver
python3 test/run_local_test.py
```

Last run: 30/30 checks passed on Postgres 16.2 (first eleven migrations). The
live-project checks in section 15 of the design document cover the twelfth.
