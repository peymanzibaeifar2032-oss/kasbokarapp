#!/bin/sh
# Encrypted PostgreSQL backup for kasbokarapp production.
# Read-only on the database: pg_dump (consistent snapshot, ACCESS SHARE locks only)
# plus SELECT count(*) in READ ONLY transactions. Never restores, never restarts
# or recreates any container, never changes schema or data.
#
# Usage: sh deploy/db-backup.sh daily|pre-release|sync
#   daily       - one backup per UTC day (skipped if today's daily already exists)
#   pre-release - fresh backup before every release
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
  echo failed > "$BASE/state/last_backup_result"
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
  echo created > "$BASE/state/last_backup_result"
  log "OK $dest/$name.cms bytes=$enc_bytes"
  return 0
}


make_inkcare_backup() {
  reason=$1
  $COMPOSE exec -T inkcare-db pg_isready -U inkcare >/dev/null 2>&1 8>&- || return 0
  ts=$(date -u +%Y%m%dT%H%M%SZ)
  name="inkcare-$reason-$ts.dump"
  plain="$BASE/tmp/$name"
  enc_tmp="$BASE/tmp/$name.cms"
  rm -f "$plain" "$enc_tmp"
  if ! $COMPOSE exec -T inkcare-db pg_dump -U inkcare -d inkcare -Fc --lock-wait-timeout=30s > "$plain" 2>/dev/null 8>&-; then
    rm -f "$plain"; log "inkcare pg_dump skipped/failed"; return 0
  fi
  if [ "$(head -c 5 "$plain")" != "PGDMP" ]; then
    rm -f "$plain"; log "inkcare dump invalid"; return 0
  fi
  if ! openssl cms -encrypt -binary -aes-256-cbc -in "$plain" -out "$enc_tmp" -outform DER "$APP_DIR/deploy/backup-cert.pem" 2>/dev/null; then
    rm -f "$plain" "$enc_tmp"; log "inkcare encrypt failed"; return 0
  fi
  rm -f "$plain"
  case "$reason" in pre-release) dest="$BASE/pre-release" ;; *) dest="$BASE/daily" ;; esac
  mv -f "$enc_tmp" "$dest/$name.cms"
  chmod 600 "$dest/$name.cms"
  log "INKCARE backup OK $dest/$name.cms"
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

upload_failure() {
  fail_category=$1
  fail_rc=$2
  fail_reason=unknown
  if [ "$fail_rc" = 124 ] || [ "$fail_rc" = 137 ]; then
    fail_reason=timeout
  elif grep -Eqi 'permission denied|repository not found|authentication|access denied|host key verification' "$BASE/state/offsite.err" 2>/dev/null; then
    fail_reason=auth
  elif grep -Eqi 'could not resolve|name or service not known' "$BASE/state/offsite.err" 2>/dev/null; then
    fail_reason=dns
  elif grep -Eqi 'rejected|non-fast-forward|fetch first' "$BASE/state/offsite.err" 2>/dev/null; then
    fail_reason=rejected
  elif grep -Eqi 'connection|network|timed out|early eof|unexpected disconnect|broken pipe|closed by remote|reset by peer|remote end hung up' "$BASE/state/offsite.err" 2>/dev/null; then
    fail_reason=network
  elif [ "$fail_category" = local ]; then
    fail_reason=local_git
  fi
  case "$fail_category" in
    push|local) echo "push_failed: $fail_reason" > "$BASE/state/offsite_status" ;;
    *) echo "pending_authorization_or_unreachable: $fail_reason" > "$BASE/state/offsite_status" ;;
  esac
  echo "$fail_category" > "$BASE/state/offsite_stage"
  log "offsite $fail_category failed: $fail_reason"
  rm -rf "$BASE/tmp/offsite-repo" "$BASE/tmp/offsite-meta"
  return 1
}

# Fetch only commit and tree metadata. Never download existing backups again.
upload_offsite() {
  ensure_offsite_key || { log "no offsite key"; echo "no_key" > "$BASE/state/offsite_status"; return 1; }
  work="$BASE/tmp/offsite-repo"
  meta="$BASE/tmp/offsite-meta"
  rm -rf "$work" "$meta"
  mkdir -p "$meta"
  OS="ssh -i $BASE/state/offsite_ed25519 -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20 -o ServerAliveInterval=15 -o ServerAliveCountMax=3 -o BatchMode=yes"

  GIT_SSH_COMMAND="$OS" timeout -k 10 60 git ls-remote --heads "$PRIVATE_REPO" > "$meta/heads" 8>&- 2>"$BASE/state/offsite.err"
  rc=$?
  if [ "$rc" != 0 ]; then upload_failure connect "$rc"; return 1; fi

  if [ -s "$meta/heads" ]; then
    GIT_SSH_COMMAND="$OS" timeout -k 10 120 git clone -q --depth 1 --filter=blob:none --no-checkout --single-branch --branch main "$PRIVATE_REPO" "$work" 8>&- 2>"$BASE/state/offsite.err"
    rc=$?
    if [ "$rc" != 0 ]; then upload_failure clone "$rc"; return 1; fi
    parent=$(git -C "$work" rev-parse HEAD)
    git -C "$work" ls-tree "$parent" > "$meta/root" 8>&- 2>"$BASE/state/offsite.err" || { upload_failure local 1; return 1; }
  else
    mkdir -p "$work"
    git -C "$work" init -q
    git -C "$work" remote add origin "$PRIVATE_REPO"
    parent=""
    : > "$meta/root"
  fi

  : > "$meta/existing"
  if awk -F '\t' '$2 == "backups" {found=1} END {exit !found}' "$meta/root"; then
    git -C "$work" ls-tree "$parent:backups" > "$meta/existing" 8>&- 2>"$BASE/state/offsite.err" || { upload_failure local 1; return 1; }
  fi

  cutoff=$(date -u -d "$KEEP_OFFSITE_DAYS days ago" +%Y%m%dT%H%M%SZ)
  awk -F '\t' -v cutoff="$cutoff" '
    {
      name=$2
      stamp=name
      sub(/^kasbokar-daily-/, "", stamp)
      sub(/^kasbokar-pre-release-/, "", stamp)
      stamp=substr(stamp, 1, 16)
      if (name ~ /^kasbokar-(daily|pre-release)-[0-9]+T[0-9]+Z[.]dump[.]cms([.]json)?$/ && stamp < cutoff) next
      print
    }' "$meta/existing" > "$meta/next"

  for f in "$BASE"/daily/*.dump.cms "$BASE"/daily/*.dump.cms.json "$BASE"/pre-release/*.dump.cms "$BASE"/pre-release/*.dump.cms.json "$BASE"/inkcare-admin-creds.cms; do
    [ -f "$f" ] || continue
    b=$(basename "$f")
    if [ "$b" = "inkcare-admin-creds.cms" ]; then
      if ! awk -F '\t' -v n="$b" '$2 == n {found=1} END {exit !found}' "$meta/next"; then
        blob=$(git -C "$work" hash-object -w -- "$f" 8>&- 2>"$BASE/state/offsite.err") || { upload_failure local 1; return 1; }
        printf '100644 blob %s\t%s\n' "$blob" "$b" >> "$meta/next"
      fi
      continue
    fi
    stamp=$(printf '%s' "$b" | sed 's/^kasbokar-daily-//; s/^kasbokar-pre-release-//; s/^inkcare-daily-//; s/^inkcare-pre-release-//' | cut -d. -f1)
    case "$stamp" in [0-9]*T[0-9]*Z) ;; *) continue ;; esac
    oldest=$(printf '%s\n%s\n' "$stamp" "$cutoff" | LC_ALL=C sort | head -1)
    if [ "$stamp" != "$cutoff" ] && [ "$oldest" = "$stamp" ]; then continue; fi
    if awk -F '\t' -v n="$b" '$2 == n {found=1} END {exit !found}' "$meta/next"; then continue; fi
    blob=$(git -C "$work" hash-object -w -- "$f" 8>&- 2>"$BASE/state/offsite.err") || { upload_failure local 1; return 1; }
    printf '100644 blob %s\t%s\n' "$blob" "$b" >> "$meta/next"
  done

  if cmp -s "$meta/existing" "$meta/next"; then
    echo ok > "$BASE/state/offsite_status"
    rm -f "$BASE/state/offsite_stage"
    rm -rf "$work" "$meta"
    return 0
  fi

  sub=$(git -C "$work" mktree --missing < "$meta/next" 8>&- 2>"$BASE/state/offsite.err") || { upload_failure local 1; return 1; }
  awk -F '\t' '$2 != "backups"' "$meta/root" > "$meta/root-next"
  printf '040000 tree %s\tbackups\n' "$sub" >> "$meta/root-next"
  tree=$(git -C "$work" mktree --missing < "$meta/root-next" 8>&- 2>"$BASE/state/offsite.err") || { upload_failure local 1; return 1; }
  if [ -n "$parent" ]; then
    commit=$(git -C "$work" -c user.name="kasbokar-backup" -c user.email="backup@localhost" commit-tree "$tree" -p "$parent" -m "backup $(date -u +%Y-%m-%dT%H:%M:%SZ)" 8>&- 2>"$BASE/state/offsite.err")
  else
    commit=$(git -C "$work" -c user.name="kasbokar-backup" -c user.email="backup@localhost" commit-tree "$tree" -m "backup $(date -u +%Y-%m-%dT%H:%M:%SZ)" 8>&- 2>"$BASE/state/offsite.err")
  fi
  rc=$?
  if [ "$rc" != 0 ]; then upload_failure local "$rc"; return 1; fi

  GIT_SSH_COMMAND="$OS" timeout -k 10 600 git -C "$work" push -q origin "$commit:refs/heads/main" 8>&- 2>"$BASE/state/offsite.err"
  rc=$?
  if [ "$rc" = 0 ]; then
    echo ok > "$BASE/state/offsite_status"
    rm -f "$BASE/state/offsite_stage"
    log "offsite upload OK"
    rm -rf "$work" "$meta"
    return 0
  fi
  upload_failure push "$rc"
  return 1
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
  backup_error=$(cat "$BASE/state/last_error" 2>/dev/null || true)
  case "$backup_error" in
    "") backup_error=none ;;
    dump_failed|dump_invalid|encrypt_failed) ;;
    *) backup_error=unknown ;;
  esac
  offsite_error=$(sed -n 's/^[^:]*: //p' "$BASE/state/offsite_status" 2>/dev/null | head -1)
  if [ "$offsite" = ok ]; then
    offsite_error=none
  else
    case "$offsite_error" in
      timeout|auth|dns|rejected|network|local_git|unknown) ;;
      *) offsite_error=unknown ;;
    esac
  fi
  offsite_stage=$(cat "$BASE/state/offsite_stage" 2>/dev/null || true)
  case "$offsite_stage" in
    connect|clone|push|local) ;;
    *) offsite_stage=none ;;
  esac
  last_backup_result=$(cat "$BASE/state/last_backup_result" 2>/dev/null || true)
  case "$last_backup_result" in
    created|failed) ;;
    *) last_backup_result=none ;;
  esac
  {
    echo "updated_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    echo "backup_error=$backup_error"
    echo "last_backup_result=$last_backup_result"
    echo "offsite_error=$offsite_error"
    echo "offsite_stage=$offsite_stage"
    echo "status=$public_status"
    echo "offsite_status=$offsite"
    echo "local_files=$((daily_count + pre_count))"
    echo "disk_free_kb=$(df -P "$BASE" | awk 'NR==2 {print $4}')"
    echo "inkcare_status=$(cat "$BASE/state/inkcare_status" 2>/dev/null | tr -cd 'A-Za-z0-9_-' || echo none)"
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
    # One-time recovery after switching to incremental uploads: create one fresh
    # encrypted backup, even if today's daily backup already exists.
    if [ ! -f "$BASE/state/upload-v3-created" ]; then
      make_inkcare_backup pre-release || true
    if make_backup pre-release; then
        touch "$BASE/state/upload-v3-created"
      fi
    elif ls "$BASE/daily"/kasbokar-daily-"$today"T*.dump.cms >/dev/null 2>&1; then
      log "daily already done for $today"
      if [ "$(cat "$BASE/state/offsite_status" 2>/dev/null)" != "ok" ]; then
        # Avoid blocking the deployment watcher with back-to-back retries.
        if [ -n "$(find "$BASE/state/offsite_status" -mmin -10 2>/dev/null)" ]; then finish; fi
        upload_offsite || true
        publish_status
      elif [ ! -f "$BASE/state/public-status-v2" ]; then
        publish_status
      fi
      finish
    else
      make_backup daily || true
      make_inkcare_backup daily || true
    fi
    ;;
  pre-release)
    # Every release gets a fresh backup immediately before code changes.
    if make_backup pre-release; then
      touch "$BASE/state/upload-v3-created"
    fi
    ;;
  sync) make_inkcare_backup pre-release || true ;;
  *) log "unknown reason $REASON"; finish ;;
esac
rotate_local
upload_offsite || true
publish_status
finish
