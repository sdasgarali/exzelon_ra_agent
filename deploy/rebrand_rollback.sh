#!/usr/bin/env bash
# =============================================================================
# Undo deploy/rebrand_migrate.sh. Run as root on the VPS:
#   bash /root/rebrand-backup-<ts>/rebrand_rollback.sh /root/rebrand-backup-<ts>
# Safe to run from any partial state the migration can leave behind: every step
# checks what is actually there before acting.
# =============================================================================
set -uo pipefail

BK="${1:?usage: rebrand_rollback.sh <backup-dir>}"
OLD_DIR=/opt/exzelon-ra-agent
NEW_DIR=/opt/neuraforz-ra-agent
OLD_DB=exzelon_ra_agent
NEW_DB=neuraforz_ra_agent
UNIT_DIR=/etc/systemd/system
NGINX_SITE=/etc/nginx/sites-available/ra-app

ok()   { echo -e "\033[0;32m[OK]\033[0m   $*"; }
warn() { echo -e "\033[1;33m[WARN]\033[0m $*"; }
fail() { echo -e "\033[0;31m[FAIL]\033[0m $*" >&2; exit 1; }
sql()  { mysql -N -B -e "$1"; }

[ "$(id -u)" -eq 0 ] || fail "run as root"
[ -f "$BK/prev_sha" ] || fail "$BK is not a rebrand backup dir"
PREV_SHA="$(cat "$BK/prev_sha")"

echo "== 1. Stop everything"
systemctl stop neuraleads-watchdog.timer neuraleads-mcp neuraforz-web neuraforz-api exzelon-web exzelon-api 2>/dev/null
ok "stopped"

echo "== 2. Database: move tables back to ${OLD_DB}"
NEW_COUNT=$(sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${NEW_DB}' AND table_type='BASE TABLE'" 2>/dev/null || echo 0)
if [ "${NEW_COUNT:-0}" -gt 0 ]; then
    OLD_COUNT=$(sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${OLD_DB}'")
    [ "$OLD_COUNT" -eq 0 ] || fail "${OLD_DB} not empty — resolve manually (dump: $BK/${OLD_DB}.sql.gz)"
    PAIRS=$(sql "SET SESSION group_concat_max_len = 1000000; SELECT GROUP_CONCAT(CONCAT('\`${NEW_DB}\`.\`',table_name,'\` TO \`${OLD_DB}\`.\`',table_name,'\`') SEPARATOR ', ')
                 FROM information_schema.tables WHERE table_schema='${NEW_DB}' AND table_type='BASE TABLE'")
    sql "RENAME TABLE ${PAIRS}" || fail "RENAME back failed"
    ok "${NEW_COUNT} tables moved back to ${OLD_DB} (empty ${NEW_DB} left in place)"
else
    ok "no tables in ${NEW_DB} — nothing to move"
fi

echo "== 3. Directory"
if [ -L "$OLD_DIR" ]; then rm -f "$OLD_DIR"; fi
if [ -d "$NEW_DIR" ] && [ ! -e "$OLD_DIR" ]; then
    mv "$NEW_DIR" "$OLD_DIR"
    ok "moved ${NEW_DIR} -> ${OLD_DIR}"
fi
[ -d "$OLD_DIR" ] || fail "${OLD_DIR} missing after move"

echo "== 4. venvs, .env files"
for venv in "$OLD_DIR/backend/venv" "$OLD_DIR/mcp_server/.venv"; do
    if [ -d "$venv" ]; then
        grep -rIl --null "$NEW_DIR" "$venv" 2>/dev/null | xargs -0 -r sed -i "s#${NEW_DIR}#${OLD_DIR}#g"
    fi
done
( cd "$BK/env" && find . -type f ) | while read -r f; do install -m 600 "$BK/env/$f" "$OLD_DIR/$f"; done
ok "venvs re-pointed; .env files restored from backup"

echo "== 5. Code back to ${PREV_SHA:0:7}"
cd "$OLD_DIR"
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then git stash; fi
git checkout -q "$PREV_SHA" && ok "checked out ${PREV_SHA:0:7} (detached; deploy.sh later returns to master)"

echo "== 6. Units + nginx"
rm -f "$UNIT_DIR/neuraforz-api.service" "$UNIT_DIR/neuraforz-web.service"
cp -a "$BK/units/"* "$UNIT_DIR/"
systemctl daemon-reload
systemctl enable exzelon-api exzelon-web >/dev/null 2>&1
cp -a "$BK/nginx-ra-app" "$NGINX_SITE"
nginx -t >/dev/null 2>&1 && systemctl reload nginx && ok "units + nginx restored"

echo "== 7. Rebuild frontend for ${PREV_SHA:0:7}, start"
( cd "$OLD_DIR/frontend" && npm run build 2>&1 | tail -3 )
systemctl start exzelon-api exzelon-web
sleep 15
systemctl start neuraleads-mcp neuraleads-watchdog.timer 2>/dev/null
code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8000/health)
[ "$code" = "200" ] && ok "health 200 — rollback complete" || warn "health returned ${code} — check journalctl -u exzelon-api"
