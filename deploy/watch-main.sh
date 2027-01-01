#!/bin/sh
# Pull GitHub main when it moves, then release.sh (backup/health/smoke/rollback).
# After DNS points here, enable-tls.sh turns on Let's Encrypt without SSH.
set -eu
APP_DIR=${APP_DIR:-/opt/kasbokarapp}
cd "$APP_DIR"
export GIT_SSH_COMMAND='ssh -i /root/.ssh/github_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new'
sh deploy/disk-cleanup.sh || true
git fetch origin main
LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)
H=$(curl -sS -m 5 http://127.0.0.1:8080/api/health 2>/dev/null || true)
NEED_REBUILD=0
echo "$H" | grep -q '"ok":true' || NEED_REBUILD=1
echo "$H" | grep -q '"shaSource":"image"' || NEED_REBUILD=1
echo "$H" | grep -q "$REMOTE" || NEED_REBUILD=1
echo "$H" | grep -q '"m0016":true' || NEED_REBUILD=1
# Live health bookingCalendar is jalali-month-v1 without a kasbokar- prefix.
echo "$H" | grep -q 'jalali-month-v1' || NEED_REBUILD=1
if [ "$LOCAL" != "$REMOTE" ] || [ "$NEED_REBUILD" = "1" ]; then
  IMG_MIG=$(docker compose --profile with-db --profile tls run --no-deps --rm --entrypoint ls web /app/migrations 2>/dev/null | tr -d '\r' || true)
  echo "$IMG_MIG" | grep -qx "0016_resources.sql" || NEED_REBUILD=1
  echo "WATCH_PULL $LOCAL -> $REMOTE rebuild=$NEED_REBUILD"
  FORCE_DEPLOY=$NEED_REBUILD sh deploy/release.sh
else
  echo "WATCH_SKIP $LOCAL"
fi
sh deploy/enable-tls.sh || true
sh deploy/tls-cleanup-once.sh || true
# Idempotent isolated INKCARE service bootstrap (skips in <10ms once live on Postgres; never fails the watch).
if [ -f deploy/inkcare-setup.sh ]; then
  INK_HEALTH=$(curl -sS -m 5 --resolve kasbokarapp.com:443:127.0.0.1 "https://kasbokarapp.com/inkcare/api/health" 2>/dev/null || true)
  if ! echo "$INK_HEALTH" | grep -q '"db_backend":"postgres"'; then
    sh deploy/inkcare-setup.sh || true
  fi
fi
# Encrypted daily DB backup (read-only pg_dump; never fails the watch).
if [ -f deploy/db-backup.sh ]; then
  sh deploy/db-backup.sh daily || true
fi
