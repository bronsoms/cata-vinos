#!/usr/bin/env bash
# Prueba supabase/schema.sql contra un Postgres local desechable.
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=${PGBIN:-/usr/lib/postgresql/16/bin}
DIR=$(mktemp -d)
PORT=54329
RUNAS=""
if [ "$(id -u)" = "0" ]; then
  chown -R postgres "$DIR"; RUNAS="runuser -u postgres --"
fi
$RUNAS "$PGBIN/initdb" -D "$DIR/data" -A trust -U postgres >/dev/null
$RUNAS "$PGBIN/pg_ctl" -D "$DIR/data" -o "-p $PORT -k $DIR" -l "$DIR/log" start -w >/dev/null
trap '$RUNAS "$PGBIN/pg_ctl" -D "$DIR/data" stop -m immediate >/dev/null; rm -rf "$DIR"' EXIT
PSQL="psql -X -q -v ON_ERROR_STOP=1 -h $DIR -p $PORT -U postgres -d postgres"
$PSQL -f supabase/test/auth_stub.sql
$PSQL -f supabase/schema.sql
$PSQL -t -A -f supabase/test/schema.test.sql
