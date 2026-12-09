# Gym app backend (Supabase, free tier)

SQL migrations, RLS policies, one Edge Function and the design document for the
gym app backend. No app source lives here.

- **Design, limits, sync protocol, decisions:** [docs/BACKEND.md](docs/BACKEND.md)
- **Migrations:** `migrations/`, applied in filename order.
- **Delete-account function:** `functions/delete-account/index.ts`
- **Ops:** `ops/backup.yml` (nightly pg_dump), `ops/check-no-secrets.sh`
- **Tests:** `test/run_local_test.py` (local Postgres, no Supabase needed)

## Apply to a project

1. Supabase dashboard, SQL editor, run each file in `migrations/` in order.
2. Put the project URL and the `sb_publishable_...` key in the app's `.env`
   (see `.env.example`).
3. `supabase functions deploy delete-account`
4. Set Site URL and redirect URLs, enable the email provider, minimum password
   length 10.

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

Last run: 30/30 checks passed on Postgres 16.2.
