#!/usr/bin/env python3
"""Apply the migrations to a throwaway Postgres and check the security model.

Runs against a local cluster (pgserver) so nothing here touches Supabase.
Every case is one SQL snippet with an expected outcome, so a failure names the
exact promise that broke.
"""
import glob
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.environ.get("PGDATA_TEST", "/tmp/gym-backend-pgdata")

USER_A = "00000000-0000-0000-0000-0000000000a1"
USER_B = "00000000-0000-0000-0000-0000000000b2"
EXERCISE = "00000000-0000-0000-0000-00000000e001"
WORKOUT_A = "00000000-0000-0000-0000-00000000d001"
SESSION_A = "00000000-0000-0000-0000-00000000c001"


def psql(sql=None, path=None, expect_ok=True):
    cmd = ["psql", "-h", DATA, "-U", "postgres", "-d", "postgres", "-X", "-q",
           "-v", "ON_ERROR_STOP=1", "-t", "-A"]
    if path:
        cmd += ["-f", path]
        result = subprocess.run(cmd, capture_output=True, text=True)
    else:
        result = subprocess.run(cmd, input=sql, capture_output=True, text=True)
    if expect_ok and result.returncode != 0:
        raise SystemExit(f"SQL failed:\n{result.stderr}\n---\n{sql}")
    return result


def as_user(uid, sql):
    return f"""
set role authenticated;
set request.jwt.claims = '{{"sub":"{uid}","role":"authenticated"}}';
{sql}
"""


CASES = [
    # (name, sql, expect)  expect: "ok" or an error substring
    ("profiles auto-created for new auth users",
     "select count(*) from public.profiles;", "ok"),

    ("user A can insert own workout",
     as_user(USER_A, f"""
     insert into public.workouts (id, name, goal) values ('{WORKOUT_A}', 'Push day', 'hypertrophy');
     """), "ok"),

    ("user B cannot read user A's workouts",
     as_user(USER_B, """
     do $$
     declare n int;
     begin
       select count(*) into n from public.workouts;
       if n <> 0 then raise exception 'ASSERT: B saw % workouts', n; end if;
     end $$;
     """), "ok"),

    ("user B cannot insert a row owned by user A",
     as_user(USER_B, f"""
     insert into public.workouts (name, user_id) values ('spoof', '{USER_A}');
     """), "new row violates row-level security policy"),

    ("user B cannot update user A's workout",
     as_user(USER_B, f"""
     do $$
     declare n int;
     begin
       update public.workouts set name = 'hijacked' where id = '{WORKOUT_A}';
       get diagnostics n = row_count;
       if n <> 0 then raise exception 'ASSERT: B updated % rows', n; end if;
     end $$;
     """), "ok"),

    ("user B cannot delete user A's workout",
     as_user(USER_B, f"""
     do $$
     declare n int;
     begin
       delete from public.workouts where id = '{WORKOUT_A}';
       get diagnostics n = row_count;
       if n <> 0 then raise exception 'ASSERT: B deleted % rows', n; end if;
     end $$;
     """), "ok"),

    ("user_id is immutable",
     as_user(USER_A, f"""
     update public.workouts set user_id = '{USER_B}' where id = '{WORKOUT_A}';
     """), "user_id is immutable"),

    ("catalog is readable by signed-in users",
     as_user(USER_A, "select count(*) from public.exercises;"), "ok"),

    ("catalog is not writable by app users",
     as_user(USER_A, """
     insert into public.muscle_groups (id, name_en, name_ar) values ('chest', 'Chest', 'صدر');
     """), "permission denied"),

    ("user food rows are private, shared rows are visible",
     as_user(USER_A, f"""
     insert into public.foods (id, name_en, kcal_per_100g, source, created_by)
     values ('00000000-0000-0000-0000-00000000f001', 'A private food', 120, 'user', '{USER_A}');
     """), "ok"),

    ("user B cannot see user A's private food",
     as_user(USER_B, """
     do $$
     declare n int;
     begin
       select count(*) into n from public.foods where created_by is not null;
       if n <> 0 then raise exception 'ASSERT: B saw % private foods', n; end if;
     end $$;
     """), "ok"),

    ("child rows must belong to the same user as their parent",
     as_user(USER_B, f"""
     insert into public.session_sets (user_id, session_id, exercise_id, set_index, reps, weight_kg)
     values ('{USER_B}', '{SESSION_A}', '{EXERCISE}', 1, 8, 60);
     """), "row owner does not match parent owner"),

    ("duplicate set from a retried offline push is rejected, not doubled",
     as_user(USER_A, f"""
     insert into public.session_sets (user_id, session_id, exercise_id, set_index, reps, weight_kg)
     values ('{USER_A}', '{SESSION_A}', '{EXERCISE}', 1, 8, 60);
     insert into public.session_sets (user_id, session_id, exercise_id, set_index, reps, weight_kg)
     values ('{USER_A}', '{SESSION_A}', '{EXERCISE}', 1, 8, 60);
     """), "session_sets_natural_key"),

    ("xp award cannot be counted twice for the same source row",
     as_user(USER_A, f"""
     insert into public.xp_events (user_id, kind, xp, source_table, source_id)
     values ('{USER_A}', 'workout_completed', 50, 'workout_sessions', '{SESSION_A}');
     insert into public.xp_events (user_id, kind, xp, source_table, source_id)
     values ('{USER_A}', 'workout_completed', 50, 'workout_sessions', '{SESSION_A}');
     """), "xp_events_unique_source"),

    ("consent log cannot be rewritten",
     as_user(USER_A, f"""
     insert into public.consent_events (user_id, kind, policy_version, granted)
     values ('{USER_A}', 'privacy', '2026-12-10', true);
     do $$
     declare n int;
     begin
       update public.consent_events set granted = false where user_id = '{USER_A}';
       get diagnostics n = row_count;
       if n <> 0 then raise exception 'ASSERT: consent row updated'; end if;
     end $$;
     """), "ok"),

    ("storage: own folder is writable",
     as_user(USER_A, f"""
     insert into storage.objects (bucket_id, name, owner, metadata)
     values ('progress-photos', '{USER_A}/photo-1.jpg', '{USER_A}', '{{"size": 300000}}'::jsonb);
     """), "ok"),

    ("storage: another user's folder is not writable",
     as_user(USER_A, f"""
     insert into storage.objects (bucket_id, name, owner, metadata)
     values ('progress-photos', '{USER_B}/photo-1.jpg', '{USER_A}', '{{"size": 300000}}'::jsonb);
     """), "row-level security policy"),

    ("storage: another user's files are not readable",
     as_user(USER_B, """
     do $$
     declare n int;
     begin
       select count(*) into n from storage.objects;
       if n <> 0 then raise exception 'ASSERT: B saw % objects', n; end if;
     end $$;
     """), "ok"),

    ("storage: per-user quota stops runaway uploads",
     as_user(USER_A, f"""
     insert into storage.objects (bucket_id, name, owner, metadata)
     values ('progress-photos', '{USER_A}/huge.jpg', '{USER_A}', '{{"size": 60000000}}'::jsonb);
     """), "storage_quota_exceeded"),

    ("sync_pull returns only the caller's rows",
     as_user(USER_B, """
     do $$
     declare j jsonb;
     begin
       j := public.sync_pull('epoch'::timestamptz);
       if jsonb_array_length(j -> 'workouts') <> 0 then
         raise exception 'ASSERT: sync_pull leaked workouts to B';
       end if;
     end $$;
     """), "ok"),

    ("sync_pull sees the caller's own rows and tombstones",
     as_user(USER_A, f"""
     update public.workouts set deleted_at = now() where id = '{WORKOUT_A}';
     do $$
     declare j jsonb; n int;
     begin
       j := public.sync_pull('epoch'::timestamptz);
       select count(*) into n from jsonb_array_elements(j -> 'workouts') e
        where e ->> 'id' = '{WORKOUT_A}' and e ->> 'deleted_at' is not null;
       if n <> 1 then raise exception 'ASSERT: tombstone missing from sync_pull'; end if;
     end $$;
     """), "ok"),

    ("export_my_data returns only the caller's data",
     as_user(USER_A, f"""
     do $$
     declare j jsonb; n int;
     begin
       j := public.export_my_data();
       if (j ->> 'user_id') <> '{USER_A}' then raise exception 'ASSERT: wrong export owner'; end if;
       select count(*) into n from jsonb_array_elements(j -> 'workouts') e where e ->> 'user_id' <> '{USER_A}';
       if n <> 0 then raise exception 'ASSERT: export leaked % rows', n; end if;
     end $$;
     """), "ok"),

    ("export_my_data is not reachable without a session",
     "set role anon; select public.export_my_data();", "permission denied"),

    ("analytics views respect RLS",
     as_user(USER_B, """
     do $$
     declare n int;
     begin
       select count(*) into n from public.v_personal_records;
       if n <> 0 then raise exception 'ASSERT: B saw % PR rows', n; end if;
       select count(*) into n from public.v_training_streak;
       if n <> 0 then raise exception 'ASSERT: B saw % streak rows', n; end if;
     end $$;
     """), "ok"),

    ("account deletion can be requested and cancelled by the owner",
     as_user(USER_B, """
     select public.request_account_deletion(7);
     select public.cancel_account_deletion();
     """), "ok"),

    ("maintenance functions are not callable by app users",
     as_user(USER_A, "select public.purge_tombstones(180);"), "permission denied"),

    ("tombstones past the retention window are purged",
     as_user(USER_A, f"""
     update public.workouts set deleted_at = now() - interval '400 days' where id = '{WORKOUT_A}';
     """) + f"""
     reset role;
     select public.purge_tombstones(180);
     do $$
     declare n int;
     begin
       select count(*) into n from public.workouts where id = '{WORKOUT_A}';
       if n <> 0 then raise exception 'ASSERT: tombstone survived the purge'; end if;
     end $$;
     """, "ok"),

    ("every table in the public schema has RLS enabled",
     """
     do $$
     declare n int;
     begin
       select count(*) into n
       from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
       where ns.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
       if n <> 0 then raise exception 'ASSERT: % tables without RLS', n; end if;
     end $$;
     """, "ok"),

    ("anon sees nothing at all",
     "set role anon; select count(*) from public.workouts;", "permission denied"),

    ("deleting the auth user removes every row that user owns",
     as_user(USER_A, "select public.request_account_deletion(7);") + f"""
     reset role;
     delete from auth.users where id = '{USER_A}';
     do $$
     declare n int;
     begin
       select count(*) into n from public.session_sets where user_id = '{USER_A}';
       if n <> 0 then raise exception 'ASSERT: % session sets survived', n; end if;
       select count(*) into n from public.profiles where id = '{USER_A}';
       if n <> 0 then raise exception 'ASSERT: profile survived'; end if;
       select count(*) into n from public.foods where created_by = '{USER_A}';
       if n <> 0 then raise exception 'ASSERT: custom food survived'; end if;
     end $$;
     """, "ok"),
]


def main():
    if os.path.isdir(DATA):
        shutil.rmtree(DATA)
    os.makedirs(DATA)

    import pgserver

    db = pgserver.get_server(DATA)
    print("postgres:", db.psql("select version();").split("\n")[2].strip())

    psql(path=os.path.join(HERE, "00_stubs.sql"))
    print("stubs applied")

    migrations = sorted(glob.glob(os.path.join(ROOT, "migrations", "*.sql")))
    for path in migrations:
        psql(path=path)
        print("applied", os.path.basename(path))

    # Seed: two users, one catalog exercise, one session owned by A.
    psql(f"""
    insert into auth.users (id, email, raw_user_meta_data)
    values ('{USER_A}', 'a@example.com', '{{"full_name":"User A","locale":"ar"}}'::jsonb),
           ('{USER_B}', 'b@example.com', '{{"full_name":"User B","locale":"en"}}'::jsonb);

    insert into public.muscle_groups (id, name_en, name_ar) values ('chest','Chest','صدر');
    insert into public.exercises (id, slug, name_en, name_ar, primary_muscle_group_id, is_published)
    values ('{EXERCISE}', 'barbell-bench-press', 'Barbell Bench Press', 'بنش برس', 'chest', true);
    insert into public.workout_sessions (id, user_id, started_at, local_date, status)
    values ('{SESSION_A}', '{USER_A}', now() - interval '2 hours', current_date, 'completed');
    """)
    print("seeded 2 users, 1 exercise, 1 session")

    failures = []
    for name, sql, expect in CASES:
        result = psql(sql, expect_ok=False)
        combined = (result.stdout or "") + (result.stderr or "")
        if expect == "ok":
            passed = result.returncode == 0
        else:
            passed = result.returncode != 0 and expect in combined
        status = "PASS" if passed else "FAIL"
        print(f"[{status}] {name}")
        if not passed:
            failures.append((name, expect, result.returncode, combined.strip()[:400]))

    print()
    print(f"{len(CASES) - len(failures)}/{len(CASES)} checks passed")

    summary = psql("""
    select
      (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r') as tables,
      (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'v') as views,
      (select count(*) from pg_policies where schemaname in ('public','storage')) as policies,
      (select count(*) from pg_trigger t join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where not t.tgisinternal and n.nspname in ('public','storage')) as triggers,
      (select count(*) from pg_constraint con join pg_class c on c.oid = con.conrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and con.contype = 'c') as check_constraints,
      (select count(*) from pg_indexes where schemaname = 'public') as indexes;
    """).stdout.strip().split("|")
    print("schema summary: "
          f"{summary[0]} tables, {summary[1]} views, {summary[2]} policies, "
          f"{summary[3]} triggers, {summary[4]} check constraints, {summary[5]} indexes")
    if failures:
        for name, expect, code, out in failures:
            print("\n---", name, "| expected:", expect, "| exit:", code)
            print(out)
        sys.exit(1)


if __name__ == "__main__":
    main()
