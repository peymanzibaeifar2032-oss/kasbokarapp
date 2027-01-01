#!/bin/sh
# Idempotent setup for the isolated INKCARE service + separate Postgres DB.
# - Generates secrets server-side into /opt/kasbokarapp/.inkcare.env (chmod 600, never printed).
# - Encrypts initial admin credentials with deploy/backup-cert.pem for private backup retrieval.
# - Creates read-only Postgres role inkcare_booking_reader with SELECT on 8 columns of bookings only.
# - Never modifies existing booking tables, schema, data, or kasbokarapp passwords.
set -eu
APP_DIR=${APP_DIR:-/opt/kasbokarapp}
COMPOSE=${COMPOSE:-"docker compose --profile with-db --profile tls"}
ENV_FILE="$APP_DIR/.inkcare.env"
MAIN_ENV="$APP_DIR/.env"
BACKUP_BASE="/var/backups/kasbokar-db"

cd "$APP_DIR"
umask 077
mkdir -p "$BACKUP_BASE/state" "$BACKUP_BASE/tmp"

STEP="init"
mark() {
  STEP="$1"
  printf '%s' "$1" > "$BACKUP_BASE/state/inkcare_status" 2>/dev/null || true
}
on_exit() {
  rc=$?
  if [ "$rc" != "0" ]; then
    printf 'fail_%s_rc%s' "$STEP" "$rc" > "$BACKUP_BASE/state/inkcare_status" 2>/dev/null || true
  fi
  if [ -f "$APP_DIR/deploy/db-backup.sh" ]; then
    sh "$APP_DIR/deploy/db-backup.sh" sync || true
  fi
}
trap on_exit EXIT
mark "started"

if [ ! -f "$ENV_FILE" ]; then
  mark "gen_env"
  INK_DB_PASS=$(openssl rand -hex 24)
  INK_SESSION=$(openssl rand -hex 32)
  INK_ADMIN_EMAIL="peyman.zibaeifar2032@gmail.com"
  INK_ADMIN_PASS="InkCare-$(openssl rand -hex 8)!"
  INK_RO_PASS=$(openssl rand -hex 24)

  cat > "$ENV_FILE" <<EOF
NODE_ENV=production
PORT=4100
INKCARE_DB_PASSWORD=$INK_DB_PASS
DATABASE_URL=postgres://inkcare:$INK_DB_PASS@inkcare-db:5432/inkcare
INKCARE_BOOKING_RO_PASSWORD=$INK_RO_PASS
BOOKING_DATABASE_URL=postgres://inkcare_booking_reader:$INK_RO_PASS@db:5432/kasbokar
SESSION_SECRET=$INK_SESSION
ADMIN_DEFAULT_EMAIL=$INK_ADMIN_EMAIL
ADMIN_DEFAULT_PASSWORD=$INK_ADMIN_PASS
INKCARE_STORAGE_DIR=/app/.storage/media
EOF
  chmod 600 "$ENV_FILE"
  echo "INKCARE_ENV_CREATED"
fi

# Always ensure encrypted admin credentials exist if backup-cert.pem is present
if [ ! -f "$BACKUP_BASE/inkcare-admin-creds.cms" ] && [ -f "$APP_DIR/deploy/backup-cert.pem" ]; then
  mark "enc_creds"
  INK_ADMIN_EMAIL=$(sed -n 's/^ADMIN_DEFAULT_EMAIL=//p' "$ENV_FILE" | head -1)
  INK_ADMIN_PASS=$(sed -n 's/^ADMIN_DEFAULT_PASSWORD=//p' "$ENV_FILE" | head -1)
  plain="$BACKUP_BASE/tmp/inkcare-admin-creds.json"
  enc="$BACKUP_BASE/tmp/inkcare-admin-creds.cms"
  printf '{"url":"https://kasbokarapp.com/inkcare/admin/","email":"%s","password":"%s"}
' "$INK_ADMIN_EMAIL" "$INK_ADMIN_PASS" > "$plain"
  if openssl cms -encrypt -binary -aes-256-cbc -in "$plain" -out "$enc" -outform DER "$APP_DIR/deploy/backup-cert.pem" 2>/dev/null; then
    mv -f "$enc" "$BACKUP_BASE/inkcare-admin-creds.cms"
    chmod 600 "$BACKUP_BASE/inkcare-admin-creds.cms"
  fi
  rm -f "$plain" "$enc"
fi

INKCARE_DB_PASSWORD=$(sed -n 's/^INKCARE_DB_PASSWORD=//p' "$ENV_FILE" | head -1)
INKCARE_BOOKING_RO_PASSWORD=$(sed -n 's/^INKCARE_BOOKING_RO_PASSWORD=//p' "$ENV_FILE" | head -1)
export INKCARE_DB_PASSWORD

if [ -f "$MAIN_ENV" ] && [ -n "$INKCARE_DB_PASSWORD" ] && ! grep -q '^INKCARE_DB_PASSWORD=' "$MAIN_ENV"; then
  printf '
INKCARE_DB_PASSWORD=%s
' "$INKCARE_DB_PASSWORD" >> "$MAIN_ENV"
  chmod 600 "$MAIN_ENV"
fi

# Idempotent READ-ONLY role on booking DB (SELECT on 8 columns of public.bookings only)
if [ -n "$INKCARE_BOOKING_RO_PASSWORD" ]; then
  mark "ro_role"
  $COMPOSE exec -T db psql -U kasbokar -d kasbokar -v ON_ERROR_STOP=1 >/dev/null <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inkcare_booking_reader') THEN
    EXECUTE format('CREATE ROLE inkcare_booking_reader LOGIN PASSWORD %L', '$INKCARE_BOOKING_RO_PASSWORD');
  ELSE
    EXECUTE format('ALTER ROLE inkcare_booking_reader WITH LOGIN PASSWORD %L', '$INKCARE_BOOKING_RO_PASSWORD');
  END IF;
END
\$\$;
GRANT CONNECT ON DATABASE kasbokar TO inkcare_booking_reader;
GRANT USAGE ON SCHEMA public TO inkcare_booking_reader;
REVOKE ALL ON TABLE public.bookings FROM inkcare_booking_reader;
GRANT SELECT (id, customer_name, customer_phone, slot_start, note, status, service_title, kind)
  ON TABLE public.bookings TO inkcare_booking_reader;
ALTER ROLE inkcare_booking_reader SET default_transaction_read_only = on;
SQL
  mark "ro_ok"
fi

mark "db_up"
$COMPOSE up -d inkcare-db

mark "build_inkcare"
$COMPOSE build inkcare

mark "up_inkcare"
$COMPOSE up -d --no-deps --force-recreate inkcare

mark "wait_health"
HEALTHY=0
i=0
while [ "$i" -lt 25 ]; do
  i=$((i + 1))
  if $COMPOSE exec -T inkcare node -e "fetch('http://127.0.0.1:4100/inkcare/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then
    HEALTHY=1
    mark "health_ok"
    break
  fi
  sleep 2
done
[ "$HEALTHY" = "1" ] || { mark "health_timeout"; exit 1; }

mark "recreate_caddy"
$COMPOSE up -d --no-deps --force-recreate caddy
mark "live_ok"
