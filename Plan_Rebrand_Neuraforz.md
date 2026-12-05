# Plan — Rebrand platform "Exzelon" → "Neuraforz"

> Status: **APPROVED 2026-12-04** — Phase 1 in progress.
> Created 2026-12-04. Owner decisions (2026-12-04): full scope incl. prod infra + GitHub repo;
> webhook = accept both headers then drop old; platform accounts = seeds/tests only.

## Rule of the rename
- **Neuraforz** = the platform owner/operator (product stays **NeuraLeads**).
- **Exzelon** = a *client* (Tenant #1) of NeuraLeads. Everything that is client data or client
  content keeps "Exzelon".

### KEEP list (client — never renamed)
| Item | Where |
|---|---|
| Tenant #1 name `Exzelon`, slug `exzelon` | `backend/app/main.py:1243`, seeds, tests |
| Outreach/follow-up template copy ("from Exzelon Consulting Inc.", "Why Exzelon?") | `backend/app/main.py:124-290` |
| Client mailboxes (NOT `support@`, which is platform) `Hr@`, `Zanemartin@`, `zane@`, `Brian@`, `David@`, `Steve@`, `Stacey@`, `Robert@`, `Jane@`, `Jane.rose@`, `Imely@`, `Britney@`, `bretiney@`, `outreach@exzelon.com` | seeds, scripts, docs |
| Sender display "Zane Martin - Exzelon" | `backend/app/db/seed.py:252` |
| AI prompt sender context "Company: Exzelon Inc." | `backend/app/services/adapters/ai/prompts.py:161` |
| "Exzelon ICP" comment | `job_sources/fantastic_jobs.py:6` |
| Tests asserting the client logo is NOT a platform default (`EXZELON_LOGO`) | `tests/unit/test_launch_legal.py`, `test_launch_warmup_gate.py` |
| Client-named historical deliverables (`*Exzelon*.docx`, SOPs, comparison reports) | repo root — historical, untouched |

### RENAME list (platform)
Platform text/docstrings/docs titles, CSS `.exzelon-tour-popover`, `exzelonScore`/`exzelon_score`/`exzelon_total`
(verify first: if API/DB field → see Phase 1 step 6), `scripts/migrate_to_exzelon.py`, systemd units, `/opt` path,
DB name, lock names, webhook header (dual-accept), platform seed/test accounts `admin@`/`operator@`/`viewer@exzelon.com`,
GitHub repo, local folder.

---

## Phase 0 — Prep
- [x] 0.1 Branch `chore/rebrand-neuraforz` off `master`
- [ ] 0.2 (BLOCKED: `docs/PROJECT_EFFORT_TRACKER.xlsx` is a legacy layout the standard tool can't read) Effort workbook: `add-item` TSK "Platform rebrand Exzelon→Neuraforz" (estimate before work)
- [x] 0.3 Generate `docs/rebrand/phase1_inventory.tsv` (script: `docs/rebrand/rebrand_phase1.py`): every occurrence → file, line, token, KEEP/RENAME, reason
- [x] 0.4 Resolve open questions (bottom) before Phase 1 edits

## Phase 1 — Code & docs (PR #1, no infra change, deploys normally)
- [x] 1.1 Platform text, docstrings, comments, docs, CLAUDE.md, CLAUDE_REFERENCE → Neuraforz (per inventory)
- [x] 1.2 Frontend: `.exzelon-tour-popover` → `.neuraforz-tour-popover` (CSS + all usages)
- [x] 1.3 Seeds/tests/docs: `admin@`/`operator@`/`viewer@exzelon.com` → `@neuraforz.com`.
      Prod super-admin row untouched (seed only runs on an empty DB — verify in code)
- [x] 1.4 **Security:** remove hardcoded fallback password `ExzelonAdmin#2026` (`main.py:1256`);
      if `SEED_EXZELON_PASSWORD` unset → generate random + log once (same pattern as `core/seed.py`)
- [x] 1.5 Webhook: accept `X-Neuraforz-Signature`/`X-Neuraforz-Event` **and** legacy `X-Exzelon-*`;
      log a deprecation warning when legacy header used. Tests for: new ok, legacy ok, both-bad 401
- [x] 1.6 `exzelon_score`/`exzelon_total`: if pure frontend/internal → rename; if API response field
      or DB column → add new name, keep old as alias for one release (column rename goes to Phase 2)
- [x] 1.7 Rename `scripts/migrate_to_exzelon.py` (git mv) + references
- [x] 1.8 Regression tests: KEEP-list guard test (tenant #1 name, template copy, client mailboxes still
      "Exzelon") + "no platform Exzelon" grep test with allowlist = KEEP list
- [x] 1.9 Full suite: `pytest`, `npm run lint`, `npm test`, `npm run build` — zero regressions
- [x] 1.10 PR → review → squash-merge → normal deploy → smoke test neuraleads.ai

## Phase 2 — Production infrastructure (PR #2 + maintenance window ~20–30 min)
Prepared in PR #2; executed only after a separate go-ahead with a chosen Chicago time.
- [x] 2.1 PR #2 contents: `deploy/systemd/neuraforz-api.service`, `neuraforz-web.service` (git mv),
      all `/opt/exzelon-ra-agent` → `/opt/neuraforz-ra-agent` (58 refs), DB name default
      `neuraforz_ra_agent`, lock names (`/tmp/neuraforz-scheduler.lock`, `GET_LOCK('neuraforz_migration')`),
      watchdog/MCP units, DR runbook, restore drill, backup filename prefix
- [x] 2.2 `deploy/rebrand_migrate.sh` (idempotent, `--dry-run`) + `deploy/rebrand_rollback.sh`
- [x] 2.3 Pre-flight: `vps-pre-deploy-checker`; full `mysqldump` + `tar` of `/opt/exzelon-ra-agent`
      (incl. `.env` files) to `/opt/backups/rebrand-YYYYMMDD/`; record SHAs; check cron, logrotate,
      nginx for old paths (`grep -r exzelon /etc`)
- [x] 2.4 Window: stop `exzelon-api`, `exzelon-web`, watchdog, MCP
- [x] 2.5 DB: create `neuraforz_ra_agent`, restore dump into it, grant `ra_user`; old DB kept read-only
- [x] 2.6 `mv /opt/exzelon-ra-agent /opt/neuraforz-ra-agent`; **recreate Python venv** (venv shebangs
      hard-code the old path); `npm ci && npm run build`; update `.env` DB name
- [x] 2.7 Install `neuraforz-*` units, `disable --now` old units; update cron/logrotate/nginx paths
- [x] 2.8 Compatibility symlink `/opt/exzelon-ra-agent → /opt/neuraforz-ra-agent` (remove after 14 days)
- [x] 2.9 Verify: `/health`, `/ready`, login, dashboard, campaign list, scheduler running exactly once,
      warmup jobs present; watch journald 15 min
- [ ] 2.10 After 7 clean days: drop old DB `exzelon_ra_agent` (**ask first**)
- [ ] 2.11 Update global `~/.claude/CLAUDE.md` port ledger, project `CLAUDE.md`, `deployment.md`, memory

## Phase 3 — GitHub repo & local folder
- [x] 3.1 Bind GitHub account for this project (ask Asgar; `git-account-bind.py`)
- [x] 3.2 `gh repo rename neuraforz_ra_agent` (GitHub auto-redirects old URLs)
- [x] 3.3 Update `origin` on local clone and on VPS `/opt/neuraforz-ra-agent`
- [ ] 3.4 Move local clone to `~/Ali/Neuraforz/NeuraLeads/` (end of session — Claude
      project memory is keyed by path; move memory dir accordingly)
- [x] 3.5 Update docs/links referencing `sdasgarali/exzelon_ra_agent`

## Phase 4 — Resource Pool header cut-over (separate repo)
- [ ] 4.1 Update Resource Pool (VPS :3002) sender to `X-Neuraforz-Signature`/`-Event`; deploy
- [ ] 4.2 Confirm zero legacy-header warnings for 7 days → PR removing `X-Exzelon-*` acceptance

## Risks & mitigations
| Risk | Mitigation |
|---|---|
| Client branding accidentally renamed | KEEP-list inventory + guard regression test |
| Prod downtime overruns | Rehearse `rebrand_migrate.sh --dry-run`; rollback script; symlink |
| venv/Next build broken by path move | Recreate venv + rebuild in window, not `mv` alone |
| Two schedulers during lock rename | All workers stopped before restart (window), not rolling |
| Webhooks rejected | Dual-accept header before Resource Pool switches |
| Old repo URL in CI/clones | GitHub redirect + update remotes |

## Decisions (answered 2026-12-04)
1. `support@exzelon.com` → **rename** to `support@neuraforz.com` (platform support).
2. Local folder: **move** clone to `~/Ali/Neuraforz/NeuraLeads/` (parent `Rizwan-Taiyab/Exzelon/` client folder stays).
3. `SEED_EXZELON_PASSWORD` — **keep** name (client tenant admin); hardcoded default still removed.
4. Phase 2 window: approved in principle — **exact Chicago date/time to be confirmed** before execution.

## Phase 1 notes (2026-12-04)
- `support@exzelon.com` turned out to be a real M365 mailbox in the client domain (535-blocked), not a
  platform address; no platform usage exists → **kept**. Decision 1 is moot unless a platform support
  address is introduced (use `support@neuraforz.com`).
- Extra client keeps found in review: `exzelon.in` domain, "Exzelon tenant/team/mailboxes/Research Analysts",
  "Exzelon logo", `Exzelon@2631` (real mailbox password value), Resource Pool integration doc generator.
- `exzelon_score`/`exzelon_total`/`exzelonScore` were local variables only (doc generators, marketing table) → renamed.
- Tenant #1 admin `admin@exzelon.com` (startup migration in `main.py`) kept: renaming would create a
  second admin in the client tenant on next prod deploy. Guarded by `test_client_content_keeps_exzelon`.
- Untracked local WIP `frontend/src/components/marketing/ROICalculator.tsx`: `exzelonCost`→`neuraforzCost` (not committed).

## Phase 2 notes (2026-12-04)
- PR #155 (phase 1) merged + deployed cf4b240.
- DB move = atomic `RENAME TABLE` (67 tables, no views/triggers/routines/events). Rehearsed on MySQL 8 with
  70 tables: default `group_concat_max_len` (1024) truncates the list — script sets it per session and
  verifies the pair count before renaming. Move + reverse both verified.
- venvs are re-pointed with sed (shebangs, .pth, editable finders) instead of rebuilt — rehearsed incl.
  an editable install with the old path removed. Script verifies imports before continuing.
- Backups: new prefix `neuraforz_ra_agent_`; old `exzelon_ra_agent_*` dumps stay listable/restorable/pruned.
- Out of scope on the VPS: `exzelonpcc.partnerwithus.tech` (client's separate PCC app), `/etc/hosts`
  `mail.exzelon.com` (client mail domain).

## Cutover log (2026-12-05 UTC)
- 04:35:31 backup `/root/rebrand-backup-20261205-043531` (DB dump 27M, env, units, nginx)
- 04:35:41 services stopped; tables moved (67/67); dir moved + symlink; venvs re-pointed OK
- Step 7 FAILED: root git "dubious ownership" on new path (root only trusted the old path).
  Rolled forward: `git config --global --add safe.directory /opt/neuraforz-ra-agent`, re-ran steps 7–10
  from the same script. Script now does this itself (PR #157).
- 04:37:43 neuraforz-api up; deploy.sh health/readiness OK; MCP + watchdog started. Downtime ≈ 2 min.
- Verified: public 200s, 67 tables, 17 users / 20,757 leads / 1,314 mailboxes, scheduler started once,
  no errors in journald, 14 legacy backups listed.
- 04:4x GitHub repo renamed `exzelon_ra_agent` -> `neuraforz_ra_agent`; local + VPS remotes updated.
- Follow-ups: drop empty `exzelon_ra_agent` schema after 2026-12-12 (ask); remove `/opt/exzelon-ra-agent`
  symlink after 2026-12-19; Phase 4 (Resource Pool header) open.
