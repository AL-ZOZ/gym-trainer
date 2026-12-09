#!/usr/bin/env bash
# Fails if a secret-shaped key, or a service-role reference in code, appears
# anywhere that can end up in the shipped app bundle.
#
#   bash supabase/ops/check-no-secrets.sh [repo-root]
#
# Exit 1 means: do not ship.

set -uo pipefail

ROOT="${1:-.}"

# Prose (markdown), SQL comments, YAML and the server-side Edge Function
# directory are skipped: naming a secret there is how a reviewer learns what to
# avoid, and the function legitimately reads the secret from its environment.
SKIP=(
  --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=dist
  --exclude-dir=build --exclude-dir=docs --exclude-dir=functions
  --exclude='*.md' --exclude='*.sql' --exclude='*.yml'
)

status=0

check() {
  local pattern="$1" why="$2" ignore_comments="${3:-no}"
  local hits
  hits=$(grep -rInE "${SKIP[@]}" "$pattern" "$ROOT" 2>/dev/null \
    | grep -v 'check-no-secrets.sh' || true)

  if [ "$ignore_comments" = "yes" ] && [ -n "$hits" ]; then
    hits=$(printf '%s\n' "$hits" | grep -vE ':[0-9]+:[[:space:]]*(#|//|--|\*|/\*)' || true)
  fi

  if [ -n "$hits" ]; then
    echo "FAIL: $why"
    printf '%s\n' "$hits" | head -20
    echo
    status=1
  fi
}

check 'sb_secret_[A-Za-z0-9_-]{8,}'          'a secret API key (sb_secret_...) is in the tree'
check 'service_role'                          'service_role is referenced in code; the app must never use it' yes
check 'SUPABASE_SERVICE_ROLE_KEY'             'the service role key name appears outside a function' yes
check 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'  'a long-lived JWT is in the tree'
check 'postgres(ql)?://[^" ]*:[^" ]*@'        'a database connection string with a password is in the tree'

if [ "$status" -eq 0 ]; then
  echo "OK: no secret-shaped keys found."
fi
exit "$status"
