#!/bin/sh
# Encrypted PostgreSQL backup for kasbokarapp production.
# Read-only on the database: pg_dump (consistent snapshot, ACCESS SHARE locks only)
# plus SELECT count(*) in READ ONLY transactions. Never restores, never restarts
# or recreates any container, never changes schema or data.
#
# Usage: sh deploy/db-backup.sh daily|pre-release|sync
#   daily       - one backup per UTC day (skipped if today's daily already exists)
#   pre-release - backup before a release (skipped if one was made < 10 min ago)
#   sync        - no dump; retry off-server upload of pending files
#
# Output: /var/backups/kasbokar-db/{daily,pre-release}/kasbokar-<reason>-<UTC>.dump.cms
# Each dump is encrypted with the PUBLIC certificate deploy/backup-cert.pem
# (openssl cms, AES-256-CBC) BEFORE it is written to its final name or leaves
# the server. The private key is NOT on the server.
# Off-server copy: private repo kasbokarapp-backups, pushed with a dedicated
# key generated on this server. Its public half is published on the public
# branch "backup-status" together with non-sensitive status only. Full manifests with row counts stay on the server and in the private backups repo. No backup content is ever pushed to the public repo.
# Always exits 0 so it can never break deploy or the watch timer.

APP_DIR=${APP_DIR:-/opt/kasbokarapp}
BASE=/var/backups/kasbokar-db
REASON=${1:-daily}
PUBLIC_REPO=git@github.com:peymanzibaeifar2032-oss/kasbokarapp.git
PRIVATE_REPO=git@github.com:peymanzibaeifar2032-oss/kasbokarapp-backups.git
KEEP_DAILY=7
KEEP_PRERELEASE=7
KEEP_OFFSITE_DAYS=30
STATUS_BRANCH=backup-status

log() { echo "[db-backup] $*"; }
finish() { exit 0; }
trap 'log "unexpected error line $LINENO"' HUP INT TERM

umask 077
mkdir -p "$BASE/daily" "$BASE/pre-release" "$BASE/tmp" "$BASE/state" 2>/dev/null || { log "cannot create $BASE"; finish; }
cd "$APP_DIR" 2>/dev/null || { log "no app dir"; finish; }

exec 8>"$BASE/state/lock"
if ! flock -w 120 8; then log "locked, skip"; finish; fi

COMPOSE="docker compose --profile with-db"
if [ -f /root/.ssh/github_deploy ]; then
  DEPLOY_SSH="ssh -i /root/.ssh/github_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20 -o BatchMode=yes"
else
  DEPLOY_SSH="ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20 -o BatchMode=yes"
fi

# 8>&- : children must not inherit the lock fd, or a leftover child keeps the lock held.
db_exec() { $COMPOSE exec -T db "$@" 8>&-; }

counts_json() {
  # exact row counts for every base table in public schema, read-only
  tables=$(db_exec psql -U kasbokar -d kasbokar -Atc "select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name" 2>/dev/null | tr -d '\r')
  printf '{'
  first=1
  for t in $tables; do
    case "$t" in *[!A-Za-z0-9_]*) continue ;; esac
    n=$(db_exec psql -U kasbokar -d kasbokar -Atc "set default_transaction_read_only=on; select count(*) from public.\"$t\";" 2>/dev/null | tr -d '\r' | grep -E '^[0-9]+$' | head -1)
    [ -n "$n" ] || n=null
    [ "$first" = 1 ] || printf ','
    first=0
    printf '"%s":%s' "$t" "$n"
  done
  printf '}'
}

make_backup() {
  reason=$1
  ts=$(date -u +%Y%m%dT%H%M%SZ)
  name="kasbokar-$reason-$ts.dump"
  plain="$BASE/tmp/$name"
  enc_tmp="$BASE/tmp/$name.cms"
  rm -f "$plain" "$enc_tmp"
  if ! db_exec pg_dump -U kasbokar -d kasbokar -Fc --lock-wait-timeout=30s > "$plain" 2>"$BASE/state/pg_dump.err"; then
    log "pg_dump FAILED: $(head -c 300 "$BASE/state/pg_dump.err" | tr '\n' ' ')"
    rm -f "$plain"; echo "dump_failed" > "$BASE/state/last_error"; return 1
  fi
  if [ "$(head -c 5 "$plain")" != "PGDMP" ] || ! db_exec pg_restore --list < "$plain" >/dev/null 2>&1; then
    log "dump invalid"; rm -f "$plain"; echo "dump_invalid" > "$BASE/state/last_error"; return 1
  fi
  plain_sha=$(sha256sum "$plain" | cut -d' ' -f1)
  plain_bytes=$(wc -c < "$plain" | tr -d ' ')
  counts=$(counts_json)
  pgv=$(db_exec pg_dump --version 2>/dev/null | tr -d '\r' | tr -cd 'A-Za-z0-9. ()')
  if ! openssl cms -encrypt -binary -aes-256-cbc -in "$plain" -out "$enc_tmp" -outform DER "$APP_DIR/deploy/backup-cert.pem" 2>"$BASE/state/enc.err"; then
    log "encryption FAILED"; rm -f "$plain" "$enc_tmp"; echo "encrypt_failed" > "$BASE/state/last_error"; return 1
  fi
  rm -f "$plain"
  case "$reason" in pre-release) dest="$BASE/pre-release" ;; *) dest="$BASE/daily" ;; esac
  mv -f "$enc_tmp" "$dest/$name.cms"
  chmod 600 "$dest/$name.cms"
  enc_sha=$(sha256sum "$dest/$name.cms" | cut -d' ' -f1)
  enc_bytes=$(wc -c < "$dest/$name.cms" | tr -d ' ')
  printf '{"file":"%s.cms","reason":"%s","created_at_utc":"%s","dump_sha256":"%s","dump_bytes":%s,"encrypted_sha256":"%s","encrypted_bytes":%s,"pg_dump":"%s","row_counts":%s}\n' \
    "$name" "$reason" "$ts" "$plain_sha" "$plain_bytes" "$enc_sha" "$enc_bytes" "$pgv" "$counts" > "$dest/$name.cms.json"
  rm -f "$BASE/state/last_error"
  log "OK $dest/$name.cms bytes=$enc_bytes"
  return 0
}

rotate_local() {
  ls -1t "$BASE/daily"/*.dump.cms 2>/dev/null | tail -n +$((KEEP_DAILY + 1)) | while read -r f; do rm -f "$f" "$f.json"; done
  ls -1t "$BASE/pre-release"/*.dump.cms 2>/dev/null | tail -n +$((KEEP_PRERELEASE + 1)) | while read -r f; do rm -f "$f" "$f.json"; done
  find "$BASE/tmp" -type f -mmin +120 -delete 2>/dev/null || true
}

ensure_offsite_key() {
  if [ ! -f "$BASE/state/offsite_ed25519" ]; then
    ssh-keygen -q -t ed25519 -N "" -C "kasbokar-vps-backup-upload" -f "$BASE/state/offsite_ed25519" >/dev/null 2>&1 || return 1
  fi
  return 0
}

upload_offsite() {
  ensure_offsite_key || { log "no offsite key"; echo "no_key" > "$BASE/state/offsite_status"; return 1; }
  work="$BASE/tmp/offsite-repo"
  rm -rf "$work"
  OS="ssh -i $BASE/state/offsite_ed25519 -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20 -o BatchMode=yes"
  if ! GIT_SSH_COMMAND="$OS" timeout 300 git clone -q "$PRIVATE_REPO" "$work" 8>&- 2>"$BASE/state/offsite.err"; then
    if grep -qi "empty" "$BASE/state/offsite.err"; then
      mkdir -p "$work" && git -C "$work" init -q
    else
      log "offsite clone failed (key not authorized yet?): $(head -c 200 "$BASE/state/offsite.err" | tr '\n' ' ')"
      echo "pending_authorization_or_unreachable: $(head -c 200 "$BASE/state/offsite.err" | tr '
' '  ' | tr -cd 'A-Za-z0-9 ._:/@()-')" > "$BASE/state/offsite_status"
      return 1
    fi
  fi
  if [ ! -d "$work/.git" ]; then
    rm -rf "$work"; mkdir -p "$work"
    GIT_SSH_COMMAND="$OS" timeout 300 git clone -q "$PRIVATE_REPO" "$work" 8>&- 2>/dev/null || { git -C "$work" init -q; git -C "$work" remote add origin "$PRIVATE_REPO"; }
  fi
  mkdir -p "$work/backups"
  cp -f "$BASE"/daily/*.dump.cms "$BASE"/daily/*.dump.cms.json "$BASE"/pre-release/*.dump.cms "$BASE"/pre-release/*.dump.cms.json "$work/backups/" 2>/dev/null || true
  # off-server retention
  find "$work/backups" -type f -mtime +$KEEP_OFFSITE_DAYS -delete 2>/dev/null || true
  git -C "$work" add -A
  if git -C "$work" diff --cached --quiet; then
    echo "ok" > "$BASE/state/offsite_status"; rm -rf "$work"; return 0
  fi
  git -C "$work" -c user.name="kasbokar-backup" -c user.email="backup@localhost" commit -q -m "backup $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  branch=$(git -C "$work" symbolic-ref --short HEAD 2>/dev/null || echo main)
  if GIT_SSH_COMMAND="$OS" timeout 600 git -C "$work" push -q origin "HEAD:$branch" 8>&- 2>"$BASE/state/offsite.err"; then
    echo "ok" > "$BASE/state/offsite_status"; log "offsite upload OK"; rm -rf "$work"; return 0
  fi
  log "offsite push failed: $(head -c 200 "$BASE/state/offsite.err" | tr '\n' ' ')"
  echo "push_failed: $(head -c 200 "$BASE/state/offsite.err" | tr '
' '  ' | tr -cd 'A-Za-z0-9 ._:/@()-')" > "$BASE/state/offsite_status"; rm -rf "$work"; return 1
}

publish_status() {
  ensure_offsite_key || true
  work="$BASE/tmp/status-repo"
  rm -rf "$work"; mkdir -p "$work"
  git -C "$work" init -q
  git -C "$work" checkout -q --orphan "$STATUS_BRANCH"
  if [ -f "$BASE/state/offsite_ed25519.pub" ]; then cp "$BASE/state/offsite_ed25519.pub" "$work/offsite-upload-key.pub"; fi

  # Public branch: publish only fixed, non-sensitive fields.
  # Full manifests remain on the server and in the private backups repo.
  daily_count=$(ls -1 "$BASE/daily"/*.dump.cms 2>/dev/null | wc -l | tr -d ' ')
  pre_count=$(ls -1 "$BASE/pre-release"/*.dump.cms 2>/dev/null | wc -l | tr -d ' ')
  offsite=$(cut -d: -f1 "$BASE/state/offsite_status" 2>/dev/null | head -1)
  case "$offsite" in
    ok|no_key|pending_authorization_or_unreachable|push_failed) ;;
    *) offsite=unknown ;;
  esac
  public_status=failed
  if [ ! -s "$BASE/state/last_error" ] && [ "$offsite" = ok ] && [ "$((daily_count + pre_count))" -gt 0 ]; then
    public_status=ok
  fi
  {
    echo "updated_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "status=$public_status"
    echo "offsite_status=$offsite"
    echo "local_files=$((daily_count + pre_count))"
    echo "disk_free_kb=$(df -P "$BASE" | awk 'NR==2 {print $4}')"
  } > "$work/status.txt"

  rm -f "$BASE/state/public-status-v2"
  git -C "$work" add status.txt 2>/dev/null
  if [ -f "$work/offsite-upload-key.pub" ]; then git -C "$work" add offsite-upload-key.pub; fi
  git -C "$work" -c user.name="kasbokar-backup" -c user.email="backup@localhost" commit -q -m "backup status $(date -u +%Y-%m-%dT%H:%M:%SZ)" || true
  if GIT_SSH_COMMAND="$DEPLOY_SSH" timeout 120 git -C "$work" push -q -f "$PUBLIC_REPO" "HEAD:$STATUS_BRANCH" 8>&- 2>"$BASE/state/status.err"; then
    touch "$BASE/state/public-status-v2"
    log "status published"
  else
    log "status publish failed: $(head -c 200 "$BASE/state/status.err" | tr '\n' ' ')"
  fi
  rm -rf "$work"
}

today=$(date -u +%Y%m%d)
case "$REASON" in
  daily)
    if ls "$BASE/daily"/kasbokar-daily-"$today"T*.dump.cms >/dev/null 2>&1; then
      log "daily already done for $today"
      if [ "$(cat "$BASE/state/offsite_status" 2>/dev/null)" != "ok" ]; then upload_offsite || true; publish_status
      elif [ ! -f "$BASE/state/public-status-v2" ]; then publish_status
      fi
      finish
    fi
    make_backup daily || true
    ;;
  pre-release)
    recent=$(find "$BASE/daily" "$BASE/pre-release" -name '*.dump.cms' -mmin -10 2>/dev/null | head -1)
    if [ -n "$recent" ]; then log "recent backup exists, skip pre-release dump"; else make_backup pre-release || true; fi
    ;;
  sync) ;;
  *) log "unknown reason $REASON"; finish ;;
esac
rotate_local
upload_offsite || true
publish_status
finish
