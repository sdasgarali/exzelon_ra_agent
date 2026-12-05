#!/usr/bin/env bash
# =============================================================================
# One-time production cutover: Exzelon -> Neuraforz infrastructure names
# (Plan_Rebrand_Neuraforz.md, Phase 2). Run as root on the VPS:
#
#   bash /opt/exzelon-ra-agent/deploy/rebrand_migrate.sh --dry-run   # checks only
#   bash /opt/exzelon-ra-agent/deploy/rebrand_migrate.sh             # cutover
#
# What it does (downtime starts at step 3, ends after step 9):
#   1. Pre-flight checks            6. Re-point venvs to the new path
#   2. Backups (DB dump, configs)   7. Pull code, install neuraforz-* units
#   3. Stop services                8. nginx include path
#   4. Move DB tables -> new DB     9. deploy.sh (build, migrate, restart, health)
#   5. mv app dir + compat symlink 10. Start MCP + watchdog
# Nothing is deleted: the old (now empty) DB, unit files, .env files and nginx
# config are kept in the backup dir. Undo with deploy/rebrand_rollback.sh <backup-dir>.
# Idempotent: re-running after success is a no-op.
# =============================================================================
set -euo pipefail

OLD_DIR=/opt/exzelon-ra-agent
NEW_DIR=/opt/neuraforz-ra-agent
OLD_DB=exzelon_ra_agent
NEW_DB=neuraforz_ra_agent
DB_USER=ra_user
OLD_API=exzelon-api; OLD_WEB=exzelon-web
NEW_API=neuraforz-api; NEW_WEB=neuraforz-web
MCP=neuraleads-mcp; WATCHDOG_TIMER=neuraleads-watchdog.timer
NGINX_SITE=/etc/nginx/sites-available/ra-app
UNIT_DIR=/etc/systemd/system
ENV_FILES=(.env backend/.env frontend/.env.local mcp_server/.env)
DRY_RUN=false; [ "${1:-}" = "--dry-run" ] && DRY_RUN=true
TS="$(date -u +%Y%m%d-%H%M%S)"
BK="${REBRAND_BACKUP_DIR:-/root/rebrand-backup-${TS}}"

G='\033[0;32m'; Y='\033[1;33m'; R='\033[0;31m'; N='\033[0m'
ok()   { echo -e "${G}[OK]${N}   $*"; }
warn() { echo -e "${Y}[WARN]${N} $*"; }
fail() { echo -e "${R}[FAIL]${N} $*" >&2; exit 1; }
step() { echo -e "\n== $*"; }
CUTOVER_STARTED=false
on_err() {
    echo -e "${R}[FAIL]${N} step failed (line $1)." >&2
    if $CUTOVER_STARTED; then
        echo "  Services are stopped / partially moved. Roll back with:" >&2
        echo "    bash ${BK}/rebrand_rollback.sh ${BK}" >&2
    fi
}
trap 'on_err $LINENO' ERR

sql() { mysql -N -B -e "$1"; }

# ---------------------------------------------------------------- 1. preflight
step "1. Pre-flight"
[ "$(id -u)" -eq 0 ] || fail "run as root"
if [ -L "$OLD_DIR" ] && [ -d "$NEW_DIR" ] && systemctl is-active --quiet "$NEW_API"; then
    ok "Already migrated ($OLD_DIR -> $NEW_DIR, $NEW_API active). Nothing to do."; exit 0
fi
[ -d "$OLD_DIR" ] && [ ! -L "$OLD_DIR" ] || fail "$OLD_DIR missing or already a symlink"
[ ! -e "$NEW_DIR" ] || fail "$NEW_DIR already exists — inspect before re-running"
sql "SELECT 1" >/dev/null || fail "mysql not reachable as root"
OLD_TABLES=$(sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${OLD_DB}' AND table_type='BASE TABLE'")
[ "$OLD_TABLES" -gt 0 ] || fail "${OLD_DB} has no tables"
OTHER_OBJS=$(sql "SELECT (SELECT COUNT(*) FROM information_schema.views WHERE table_schema='${OLD_DB}')
  + (SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema='${OLD_DB}')
  + (SELECT COUNT(*) FROM information_schema.routines WHERE routine_schema='${OLD_DB}')
  + (SELECT COUNT(*) FROM information_schema.events WHERE event_schema='${OLD_DB}')")
[ "$OTHER_OBJS" -eq 0 ] || fail "${OLD_DB} has views/triggers/routines/events — RENAME TABLE plan not safe"
NEW_EXISTS=$(sql "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name='${NEW_DB}'")
if [ "$NEW_EXISTS" -gt 0 ]; then
    NEW_TABLES=$(sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${NEW_DB}'")
    [ "$NEW_TABLES" -eq 0 ] || fail "${NEW_DB} exists and is not empty"
fi
for u in "$OLD_API" "$OLD_WEB" "$MCP"; do systemctl cat "${u}.service" >/dev/null 2>&1 || fail "unit $u not found"; done
nginx -t >/dev/null 2>&1 || fail "nginx config already invalid — fix first"
grep -q "$OLD_DIR" "$NGINX_SITE" || warn "nginx site has no $OLD_DIR reference"
FREE_KB=$(df --output=avail -k /root | tail -1)
[ "$FREE_KB" -gt 2000000 ] || fail "less than 2 GB free for backups"
cd "$OLD_DIR"; PREV_SHA="$(git rev-parse HEAD)"
git fetch -q origin master
git show "origin/master:deploy/systemd/${NEW_API}.service" >/dev/null 2>&1 \
    || fail "origin/master has no deploy/systemd/${NEW_API}.service — merge the Phase 2 PR first"
ok "old dir, ${OLD_DB} (${OLD_TABLES} tables), units, nginx, disk, origin/master all good; current ${PREV_SHA:0:7}"
if $DRY_RUN; then
    echo; ok "Dry run complete — no changes made. Backup dir would be: ${BK}"; exit 0
fi

# ---------------------------------------------------------------- 2. backups
step "2. Backups -> ${BK}"
mkdir -p "$BK/env" "$BK/units"; chmod 700 "$BK"
echo "$PREV_SHA" > "$BK/prev_sha"
mysqldump --single-transaction --no-tablespaces --routines --triggers "$OLD_DB" | gzip > "$BK/${OLD_DB}.sql.gz"
gunzip -c "$BK/${OLD_DB}.sql.gz" | tail -n 3 | grep -q "Dump completed" || fail "dump integrity check failed"
for f in "${ENV_FILES[@]}"; do
    if [ -f "$OLD_DIR/$f" ]; then install -D -m 600 "$OLD_DIR/$f" "$BK/env/$f"; fi
done
cp -a "$UNIT_DIR/${OLD_API}.service" "$UNIT_DIR/${OLD_WEB}.service" "$UNIT_DIR/${MCP}.service" "$BK/units/"
for u in neuraleads-watchdog.service neuraleads-watchdog.timer; do
    if [ -f "$UNIT_DIR/$u" ]; then cp -a "$UNIT_DIR/$u" "$BK/units/"; fi
done
cp -a "$NGINX_SITE" "$BK/nginx-ra-app"
cp "$OLD_DIR/deploy/rebrand_rollback.sh" "$BK/" 2>/dev/null \
    || git -C "$OLD_DIR" show origin/master:deploy/rebrand_rollback.sh > "$BK/rebrand_rollback.sh"
ok "DB dump $(du -h "$BK/${OLD_DB}.sql.gz" | cut -f1), env files, units, nginx saved"

# ---------------------------------------------------------------- 3. stop
step "3. Stop services (downtime starts)"
CUTOVER_STARTED=true
systemctl stop "$WATCHDOG_TIMER" 2>/dev/null || true
systemctl stop "$MCP" "$OLD_WEB" "$OLD_API"
ok "stopped $OLD_API $OLD_WEB $MCP $WATCHDOG_TIMER"

# ---------------------------------------------------------------- 4. database
step "4. Move tables ${OLD_DB} -> ${NEW_DB}"
read -r CHARSET COLLATION < <(sql "SELECT default_character_set_name, default_collation_name FROM information_schema.schemata WHERE schema_name='${OLD_DB}'")
sql "CREATE DATABASE IF NOT EXISTS \`${NEW_DB}\` CHARACTER SET ${CHARSET} COLLATE ${COLLATION}"
PAIRS=$(sql "SET SESSION group_concat_max_len = 1000000; SELECT GROUP_CONCAT(CONCAT('\`${OLD_DB}\`.\`',table_name,'\` TO \`${NEW_DB}\`.\`',table_name,'\`') SEPARATOR ', ')
             FROM information_schema.tables WHERE table_schema='${OLD_DB}' AND table_type='BASE TABLE'")
[ "$(grep -o ' TO ' <<<"$PAIRS" | wc -l)" -eq "$OLD_TABLES" ] || fail "RENAME list incomplete — aborting before any table moved"
sql "RENAME TABLE ${PAIRS}"
sql "GRANT ALL PRIVILEGES ON \`${NEW_DB}\`.* TO '${DB_USER}'@'localhost'; FLUSH PRIVILEGES"
MOVED=$(sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${NEW_DB}'")
[ "$MOVED" -eq "$OLD_TABLES" ] || fail "moved ${MOVED}/${OLD_TABLES} tables"
ok "${MOVED} tables moved atomically; ${DB_USER} granted on ${NEW_DB} (old empty schema kept)"

# ---------------------------------------------------------------- 5. directory
step "5. Move ${OLD_DIR} -> ${NEW_DIR}"
mv "$OLD_DIR" "$NEW_DIR"
ln -s "$NEW_DIR" "$OLD_DIR"
for f in "${ENV_FILES[@]}"; do
    if [ -f "$NEW_DIR/$f" ]; then
        sed -i -e "s#${OLD_DIR}#${NEW_DIR}#g" -e "s#\b${OLD_DB}\b#${NEW_DB}#g" "$NEW_DIR/$f"
    fi
done
grep -qE "^(PROD_)?DB_NAME=${NEW_DB}$" "$NEW_DIR/.env" "$NEW_DIR/backend/.env" 2>/dev/null \
    || warn "no DB_NAME=${NEW_DB} line found in .env files — app will use config default (${NEW_DB})"
ok "moved; ${OLD_DIR} is now a compatibility symlink; .env paths/DB name updated"

# ---------------------------------------------------------------- 6. venvs
step "6. Re-point Python venvs to ${NEW_DIR}"
for venv in "$NEW_DIR/backend/venv" "$NEW_DIR/mcp_server/.venv"; do
    if [ ! -d "$venv" ]; then continue; fi
    grep -rIl --null "$OLD_DIR" "$venv" 2>/dev/null | xargs -0 -r sed -i "s#${OLD_DIR}#${NEW_DIR}#g"
done
"$NEW_DIR/backend/venv/bin/python" -c "import fastapi, uvicorn, sqlalchemy" \
    || fail "backend venv broken after re-point"
head -1 "$NEW_DIR/backend/venv/bin/uvicorn" | grep -q "$NEW_DIR" || fail "uvicorn shebang not updated"
if [ -d "$NEW_DIR/mcp_server/.venv" ]; then
    "$NEW_DIR/mcp_server/.venv/bin/python" -c "import sys; print(sys.prefix)" | grep -q "$NEW_DIR" \
        || fail "mcp venv broken after re-point"
fi
ok "venvs re-pointed and importable"

# ---------------------------------------------------------------- 7. code + units
step "7. Pull code, install ${NEW_API}/${NEW_WEB} units"
# Repo is owned by ra-user; root's git only trusted the old path ("dubious ownership").
git config --global --get-all safe.directory | grep -qx "$NEW_DIR" \
    || git config --global --add safe.directory "$NEW_DIR"
cd "$NEW_DIR"
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then git stash; fi
git pull -q --ff-only origin master
install -m 644 "deploy/systemd/${NEW_API}.service" "$UNIT_DIR/${NEW_API}.service"
install -m 644 "deploy/systemd/${NEW_WEB}.service" "$UNIT_DIR/${NEW_WEB}.service"
for u in "${MCP}.service" neuraleads-watchdog.service; do
    if [ -f "$UNIT_DIR/$u" ]; then
        sed -i -e "s#${OLD_DIR}#${NEW_DIR}#g" -e "s#${OLD_API}#${NEW_API}#g" "$UNIT_DIR/$u"
    fi
done
systemctl disable "$OLD_API" "$OLD_WEB" >/dev/null 2>&1 || true
rm -f "$UNIT_DIR/${OLD_API}.service" "$UNIT_DIR/${OLD_WEB}.service"   # copies are in ${BK}/units
systemctl daemon-reload
systemctl enable "$NEW_API" "$NEW_WEB" >/dev/null 2>&1
ok "code at $(git rev-parse --short HEAD); ${NEW_API}/${NEW_WEB} enabled; MCP/watchdog units re-pointed"

# ---------------------------------------------------------------- 8. nginx
step "8. nginx"
sed -i "s#${OLD_DIR}#${NEW_DIR}#g" "$NGINX_SITE"
if ! nginx -t >/dev/null 2>&1; then
    cp -a "$BK/nginx-ra-app" "$NGINX_SITE"; fail "nginx -t failed — original config restored"
fi
systemctl reload nginx
ok "nginx include path updated and reloaded"

# ---------------------------------------------------------------- 9. deploy
step "9. deploy.sh (build, migrations, restart, health)"
bash "$NEW_DIR/deploy/deploy.sh"

# ---------------------------------------------------------------- 10. extras
step "10. Start MCP + watchdog"
systemctl start "$MCP"
systemctl start "$WATCHDOG_TIMER" 2>/dev/null || true
sleep 3
systemctl is-active --quiet "$MCP" || fail "$MCP did not start (journalctl -u $MCP)"
CUTOVER_STARTED=false
ok "Cutover complete. Backup: ${BK}"
echo "  Old DB schema '${OLD_DB}' is empty and kept; drop it after 7 clean days (ask the owner)."
echo "  Remove the ${OLD_DIR} symlink after 14 days."
