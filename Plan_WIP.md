# Plan WIP

## PLATFORM REBRAND EXZELON -> NEURAFORZ (2026-12-04) — branch chore/rebrand-neuraforz
> Full plan: `Plan_Rebrand_Neuraforz.md`. Exzelon stays as client (Tenant #1). Phase 1 (code/docs) done locally,
> uncommitted pending test results; NEXT: commit, bind GitHub account, PR. Phase 2 (prod infra) needs a Chicago window.
- [x] 1. Phase 1 rename (224 lines, 56 files) + webhook dual-header + seed password fix + guard tests
- [ ] 2. Commit + PR (GitHub account binding needed)
- [ ] 3. Phase 2 prod infra / Phase 3 repo + move clone to ~/Ali/Neuraforz/NeuraLeads / Phase 4 RP header

## WARMUP DAY ONCE PER CALENDAR DAY (2026-11-13) — branch bugfix/warmup-day-once-per-day
> Every assessment advanced warmup_days_completed, so manual "Run Assessment" skipped ramp days (~1,000 manual runs Mar-Sep).
- [x] 1. assess_mailbox: advance only while day <= calendar days since warmup_started_at (legacy rows w/o start date unchanged)
- [x] 2. 5 unit tests; full suite 2344 passed
- [x] 3. PR #154 merged + DEPLOYED b5b3b73 16:26 UTC (backup pre-deploy-20261113-162534.sql.gz)

## WARMUP ASSESSMENT HISTORY (2026-11-13) — branch bugfix/warmup-assessment-history
> Prod: nightly assessment ran once globally, JobRun saved as tenant 1 -> Neuraforz (tenant 2) history had 1 run.
- [x] 1. job_daily_assessment loops active tenants (own settings + own JobRun), per-tenant error isolation
- [x] 2. History tab requests pipeline_name=warmup_assessment server-side (was last-200-of-all-types then client filter)
- [x] 3. Tests (old test asserted the global run -> updated); full suite 2339 passed; tsc clean
- [x] 4. PR #153 merged + DEPLOYED 187601e 15:58 UTC (backup pre-deploy-20261113-155735.sql.gz)
- [ ] 5. Verify after 2026-11-14 00:05 UTC: job_runs has a warmup_assessment row per active tenant incl. tenant 2

## WARMUP HEALTH SCORE v2 (2026-11-13) — APPROVED (D1 20%, D2 platform age w10, D3 40/60/80, D4 display only)
> Plan: docs/PLAN_WARMUP_HEALTH_SCORE_V2.md. Next step: implement task 2 on a feature branch.

## WARMUP FOLLOW-UPS (2026-11-13) — branch bugfix/warmup-maintenance-profiles
> User: "fix those also" (after #151). Scope: maintenance warmup for warmed mailboxes, invalid profile JSON, exzelon.com DNS.
- [x] 1. Maintenance warmup: cold_ready/active mailboxes join the peer pool (send + receive + reply), capped by
      warmup_maintenance_daily_limit (default 4 warmup emails/day, counted from warmup_emails) so campaign capacity is kept.
      Toggle warmup_maintenance_enabled (default true).
- [x] 2. Profiles: validate config_json (object with total_days + phase_1..4 {days,min_emails,max_emails}) on create/update;
      frontend default '{{}}' -> valid Standard template; repair prod row "demo" (id 4).
- [ ] 3. exzelon.com DKIM missing (no selector1/2 CNAME; M365 DKIM off, DNS at Hostinger) -> user action, not code.
- [x] 4. PR #152 merged + DEPLOYED 572412c 15:20 UTC (backup pre-deploy-20261113-151927.sql.gz); prod "demo" profile (id 4) config repaired to Standard ramp.

## WARMUP REPLY LIMIT FIX (2026-11-13) — PR #151, DEPLOYED 6ca13b1 14:45 UTC
> Prod check: 290 of 301 new neuraforz mailboxes (day 1, limit 2) sent 3-10 warmup emails because
> run_auto_reply_cycle never checked daily_send_limit. User: "fix", then "merge and deploy".
- [x] 1. Auto-reply skips a replier at its daily limit (email stays answerable after reset, 24h window)
- [x] 2. Peer send loop reserves reply share of the limit (new_thread_budget, min 1) so reply rate holds
- [x] 3. 12 unit tests; full suite 2321 passed; CI green; deployed (backup pre-deploy-20261113-144158.sql.gz), /health + /ready OK
- [ ] 4. Verify tomorrow (after 00:00 UTC reset): no warming_up mailbox has emails_sent_today > daily_limit; health stays ~85
- [ ] 5. Open follow-ups: cold_ready mailboxes excluded from peer pool (health stuck at 75); 3 exzelon.com mailboxes dns_score 65;
      "demo" warmup profile has invalid config_json "{{}}"; last_assessed_at never populated

## SITE AUDIT FIXES (2026-11-11) — branch bugfix/site-audit-fixes
> Live audit of https://neuraleads.ai found 5 issues + 3 minor. User: "fix all of them". DEPLOYED 2026-11-11 18:50 UTC (d311345, PR #150).
- [x] 1. /api/docs blank: CSP exemption lists /docs but docs live at /api/docs (security_headers.py) + fix test
- [x] 2. Public OpenAPI exposes super-admin routes: hide admin_tenants + backups routers from schema (docs stay public)
- [x] 3. No robots.txt / sitemap.xml: add frontend app/robots.ts + app/sitemap.ts
- [x] 4. No og:image / canonical / per-page titles on auth pages: metadataBase, OG image, canonicals
- [x] 5. Duplicate security headers (nginx + app): drop nginx add_header dupes, pass X-Forwarded-Proto on /health (live nginx needs manual apply on VPS)
- [x] 6. Minor: /dashboard calls /billing/usage before auth; /features 1px mobile overflow; 404 page has no h1
- [x] 7. Tests green (backend 2309, jest 171, build OK); PR #150 squash-merged + deployed (pre-deploy dump
      backups/pre-deploy-20261111-184807.sql.gz). Live nginx ra-app edited in place (backup
      /root/nginx-backups/ra-app.bak-20261111-185024), nginx -t ok, reloaded. Live re-crawl: all pages clean,
      headers single, /api/docs renders, robots/sitemap/og live. Leftover: Swagger UI itself scrolls sideways on phones (3rd-party).

## SESSION_CONTEXT_RETRIEVAL
> PICKUP 2026-10-08 (session ended 2026-10-07 ~19:00 UTC). Prod 138fb40 + docs, all services up.
> Ratings given to user: launch readiness 62/100, bug-free 65/100. Agreed next steps, in order:
>  1. Diagnose 454/503 mailboxes with connection_status=failed (read-only first), fix creds/OAuth;
>     also "OAuth token refresh failed" in API logs. Then a small controlled send to prove deliverability.
>  2. Verify the 02:00 UTC daily backup ran (first since 2026-08-12); check 03:00 tenant cleanup and
>     04:30 retention purge results (6 empty Free tenants deactivated, 73 archived leads + 1 contact purged).
>  3. Rebuild campaign 44 from fresh leads (paused; stale July leads, 7 test contacts, Pinnacle 14 > cap 5).
>  4. Stripe (only when user says so), stale Playwright suite, Deals board 63-column bug, deploy.sh
>     (wait for workers ~15s before health check + auto backup), find the master force-pusher.
>  Open decisions: WarmupProfile/warmup config global; AI rewrite/spam suggestions not credit-metered.
>  LOST LOCAL CHANGES (my error, git reset --hard on 2026-10-07): uncommitted edits to
>  frontend/e2e/pricing-credits.spec.ts and frontend/next.config.js are gone; recover from VS Code
>  Local History if needed. Never hard-reset with uncommitted work present.
> 2026-10-07: MCP connector built on branch feature/mcp-connector (Plan_MCP_Connector.md, slices 1-5 done):
> API-key scopes enforced, Settings "API Keys & MCP" tab, mcp_server/ package (82 tools, stdio + hosted HTTP).
> DONE 2026-10-07: PR #122 merged (21ed0d5) and deployed; https://neuraleads.ai/mcp live (neuraleads-mcp, :8010).
> origin/master had been force-reset to 7948bec a 3rd time (2026-09-25 18:38 UTC) — restored by fast-forward.
> NEXT: (1) USER: find what force-pushes master (resets within ~30 min of merges, as sdasgarali) and add a
> no-bypass "block force-push" ruleset (ruleset API returned 500 for me; changing it also needs user permission).
> (2) fix backend tenant-scoping gaps in CLAUDE_REFERENCE/mcp-connector.md. (3) startup "Failed to seed demo
> data" duplicate 'TechCorp Solutions' for tenant 2 on every API start (pre-existing, harmless, noisy).
> 2026-10-07 PHASE 2 LIVE (prod 138fb40, PR #126): MCP 148 tools + platform-wide tenant-isolation fixes
> (Plan_MCP_Phase2.md). Startup demo seeding removed (user). OPEN DECISIONS: (1) automation_master_enabled=false
> since 2026-08-12 => RESOLVED 2026-10-07 18:50 UTC (user): campaign 44 PAUSED first (stale 2026-07-17 leads,
> 7 test contacts enrolled, Pinnacle 14 contacts > cap 5), then master switch ON. Verified: campaign job runs,
> 0 sends. Resumed: daily backup 02:00 UTC (none since 08-12), billing/credits/inbox jobs. First night:
> 03:00 deactivates 6 empty Free tenants (7,8,9 demo; 10,11 mkb; 13 masum); 04:30 purges 73 archived leads +
> 1 contact (>180d). Lead sourcing stays off (own toggle). TODO: rebuild campaign 44 from fresh leads;
> verify tomorrow that the 02:00 backup ran. (2) WarmupProfile + warmup
> config are global; (3) AI calls in email-preview rewrite/spam suggestions not credit-metered.
> 2026-10-07 LIVE TEST (prod 7e5759c): 70/70 pass — REST scope enforcement (9), all 52 read tools via
> https://neuraleads.ai/mcp, read-key refusals, confirm gates. Used temp keys 2,3 on sandbox tenant 12 (revoked).
> Fixed+deployed #124: API-key creation 500'd on MySQL (12-char prefix, VARCHAR(8)). 4th force-reset of master
> at 15:44 UTC; new ruleset 24662252 "Block force-push on master (no bypass)" now blocks it. Source still unknown.
> Follow-ups: (a) GET /contacts/stats leaks a cross-tenant `linked_to_leads` count (unlinked goes negative);
> (b) /leads/ai-search parses the word "in" as state IN (Indiana); (c) suggest_reply / suggest_subject_lines
> are POSTs, so read keys can't use them — allowlist or re-annotate as write.
> 2026-09-25: prod moved to https://neuraleads.ai (old host 301s; see DOMAIN CHANGE below).
> 2026-09-25: prod on master dcf93de, Alembic head 0005. Shipped: Resend system mail (no-reply@neuraleads.ai),
> signup-verification bypass fix (#119), top-ups $20/1k + 12-month expiry (#120, Plan_Topup_Pricing_Expiry.md).
> WARNING: origin/master was force-reset to 7948bec TWICE on 2026-09-25 (16:18, 17:28 UTC) by an unknown
> source under the sdasgarali account. Before any deploy, confirm `git log origin/master` still contains
> dcf93de; if not, do NOT deploy from master (would drop migration 0005's code + domain + verify fix).
> 2026-09-23 session ended. Prod was on master d620771+docs
> (credit/pricing system, one-user workspaces, plan-change billing fixes, user-delete FK fix),
> MySQL, Alembic head 0004. Full prod Playwright run: 54 pass / 24 fail / 25 not run / 2 skipped;
> all 10 new pricing/one-user tests PASS. Failures = outdated tests, except ONE real bug below.
> Resume with the "Immediate TODO" list.

## DOMAIN CHANGE -> neuraleads.ai (2026-09-25, branch chore/domain-neuraleads-ai)
User: apex neuraleads.ai, old ra.partnerwithus.tech 301-redirects, code + prod cutover.
- [x] 1. Code: EFFECTIVE_FRONTEND_URL replaces hardcoded host in verify/reset/deal emails; configs, deploy.sh, docs, tests
- [x] 2. PR #117 squash-merged (29aff66)
- [x] 3. DNS A @ + www -> 187.124.74.175 (DNS-only) added by user
- [x] 4. VPS cutover DONE 2026-09-25: LE cert neuraleads.ai+www (exp 2026-12-24); nginx ra-app serves
      neuraleads.ai, www + ra.partnerwithus.tech 301 -> https://neuraleads.ai$request_uri; root .env
      PROD_BASE_URL/PROD_CORS_ORIGINS updated; frontend .env.local rebuilt; settings.warmup_tracking_base_url
      updated. Backups: /root/nginx-backups/ra-app.bak-20260925-160709, /root/exzelon-{root,frontend}-env.bak-20260925-160709
- [ ] 5. USER: add https://neuraleads.ai/dashboard/mailboxes as redirect URI in the Azure (MS365) app, then
      set MS365_OAUTH_REDIRECT_URI to it in /opt/neuraforz-ra-agent/.env + restart neuraforz-api.
      Until then it deliberately stays on ra.partnerwithus.tech (301 keeps ?code= and lands on the new host).
- [ ] 6. Later: drop https://ra.partnerwithus.tech from PROD_CORS_ORIGINS once nothing uses it.

## Immediate TODO (pickup 2026-09-24)
- [ ] 1. PROD: daily_send_limit is 30, must be 35 (e2e settings test changed it; my DB restore was
      blocked by the auto-mode classifier). User sets it in Settings > Business Rules, or grants a
      prod-DB write. Snapshot of both settings tables: /opt/neuraforz-ra-agent/backups/pre-e2e-settings.json
- [ ] 2. PROD: decide keep/delete "E2E Sandbox" tenant #12 + its admin user #32
      (kabirbiswas131+e2e@gmail.com; random password in the 09-23 session scratchpad only).
- [ ] 3. REAL BUG: Deals board in super-admin "All Tenants" view shows 63 columns (each tenant's
      7 stages side by side: "New Lead" x9, ...). Data is fine per tenant. Fix: merge columns by
      stage name/order in the all-tenants view.
- [ ] 4. Update the 24 outdated Playwright tests: duplicated sidebar nav (5), pagination text now
      shown twice (6), UI/layout drift (5), intended behaviour changes (3: SA must pick tenant to
      create template; create-user has tenant+role selects; admins have no Add User), mailbox
      count now 1,012 (1), empty sandbox tenant data (4).
      2026-10-01 re-run on neuraleads.ai (read-only subset, 18 data-changing tests excluded):
      54 pass / 20 fail / 2 skip / 11 not run. All 20 = stale tests or the Free-plan admin account
      (masumkabirbiswas@ is Free; pricing spec expects Max) — no new real bugs. Extra stale causes:
      inbox/email-preview panel class is now md:w-[3x0px]; users spec role list lacks bdm/recruiter;
      deals "Avg Deal Size" card removed; mailboxes expects 5 (now 503); leads search parses wrong <p>.
- [ ] 5. Optional cleanup: old "E2E Test Deal ..." / "E2E Test Template ... (Copy)" rows in prod
      from months-old test runs. Exzelon has 1,012 mailboxes vs its 999 limit (FYI).
- [ ] 6. Make deploy.sh take a backup + run `alembic upgrade head` (today done by hand; see
      CLAUDE_REFERENCE/deployment.md "Database Migrations").
- [ ] 7. User should change the super-admin password (it was shared in chat).
Uncommitted on purpose: frontend/playwright.local.config.ts (localhost), frontend/playwright.prod-run.config.ts
(prod run), frontend/e2e/pricing-credits.spec.ts origin-aware API fix. Repo playwright.config.ts
still has baseURL = PRODUCTION.

## SUPABASE MIGRATION — CANCELLED 2026-09-23 (user decision: stay on MySQL)
Do NOT migrate to Supabase/Postgres. Prod stays on MySQL on the VPS. `Plan_Supabase_Migration.md`
is kept for reference only. The small Postgres-ready prep already on master (psycopg2-binary,
portable JobRun LONGTEXT, DB_TYPE=postgresql URL builder) is inert with DB_TYPE=mysql.

## STRIPE — DEFERRED 2026-09-23 (user: "dont setup stripe yet")
Do not configure Stripe on prod until the user asks. Until then Upgrade / credit top-up show
"Online payments are not configured" — expected, not a bug.

## PROD DEPLOY — DONE 2026-09-23 (master 4624c72 live; Alembic head 0004)
Prod was at master a20b29a. deploy.sh does NOT run Alembic and takes NO backup -> manual:
- [x] 1. push feature/credit-system-pricing, PR, squash-merge to master
- [x] 2. mysqldump neuraforz_ra_agent -> /opt/neuraforz-ra-agent/backups/pre-credit-system-<ts>.sql.gz
- [x] 3. alembic current; stamp 0001_baseline if unstamped; alembic upgrade head (0002-0004)
- [x] 4. git pull, pip install, npm run build, restart neuraforz-api + neuraforz-web
- [x] 5. health checks (api, site, login, migration logs)
ROLLBACK: restore backups/pre-migrate-20260923-125816.sql.gz + `git checkout a20b29a` + rebuild + restart.
Verified: all pages 200, 0 tracebacks, plans enterprise->max x3, starter->free x3.
NEXT: user-led production testing. Stripe deliberately NOT configured (deferred by user).

## ONE USER, ONE WORKSPACE — DONE 2026-09-23 (plan: `Plan_Remove_Seats_LOB.md`)
User decision: anyone who signs up becomes a tenant under the platform and is its ONLY user;
they cannot add users, LOBs or tenants — super_admin only. PLAN_MATRIX max_users=1/max_lobs=1
on every tier; POST /users + /auth/register + LOB writes = super_admin; a tenant admin's
personal mailbox no longer mints a login user; LOB UI + "Add User" hidden for non-super-admin;
seat/LOB rows removed from pricing, usage panel, custom-quote, docs, terms; homepage ROI
calculator (per-seat savings pitch, stale $49 prices) removed. Nothing deleted, no migration.
Local Playwright: `e2e/pricing-credits.spec.ts` 10/10 green (run with the uncommitted
`frontend/playwright.local.config.ts` — prod baseURL otherwise!).
LEGACY Playwright suite vs local empty DB: 30 pass / 38 fail / 30 not run — mostly empty-data
assertions + strict-mode selectors that predate the duplicated mobile/desktop nav. Not triaged.
## BILLING PLAN-CHANGE FIXES — DONE 2026-09-23 (tests: test_plan_change_credits.py)
- [x] 1. `credit_metering.adjust_allowance_for_plan_change(db, tenant, old_allowance)`: remaining
      allowance moves by (new - old). Upgrade adds the difference now; downgrade lowers it but
      never below 0 and never deepens existing overage. Top-ups untouched. Stale period -> the
      normal refill (already on the new plan) and no delta.
- [x] 2. `services/billing/plan_change.change_plan(db, tenant, new_plan, reason)` = the ONE way a
      plan changes: sets tenant.plan + adjusts credits + logs. Used by `upsert_from_stripe` and
      admin_tenants update (which also snapshots old allowance for custom credit edits).
- [x] 3. `upsert_from_stripe`: status canceled/unpaid -> change_plan(free). past_due keeps the
      plan (Stripe is still retrying; ELR-023 handles suspension). Only acts when the event is
      for the tenant's CURRENT subscription (an old sub's late "deleted" must not downgrade a
      tenant who has since re-subscribed).
- [x] 4. Tests: upgrade mid-month, downgrade clamp, overage preserved, top-ups kept, stale period,
      webhook deleted/unpaid -> free, past_due keeps plan, stale-sub event ignored, admin change.
- [x] 5. Full suite, docs (multi-tenancy.md), commit locally.

## TRANSACTIONAL MAIL — RESEND (added 2026-09-22)
System mail (verification, password reset, deal notifications, invoices) now runs through
`services/adapters/transactional/` — Resend or SMTP, chosen by `SYSTEM_MAIL_PROVIDER`
(auto | resend | smtp | none). Key lives in `.env` only (gitignored); `.env.example` has
blank placeholders. Verified live: sends return a Resend message id.
HARD RULE: Resend is TRANSACTIONAL ONLY. Cold outreach keeps going through each tenant's
own mailboxes — their domain reputation, warmup, the 30/day send-gate pacing — and Resend's
terms ban cold email outright. `test_transactional_mail.py` asserts `campaign_engine` and
`pipelines/outreach` never import the transactional package.
Sender order: tenant's own SMTP > global provider > none. Forcing `resend`/`smtp` does NOT
silently fall back — mail from an unexpected sender is harder to debug than no mail.
`billing_mailer` had its own duplicate SMTP block that skipped silently whenever SMTP_HOST
was unset (so a Resend-only deploy would have sent zero invoices); it now routes through
`send_system_email` and gained PDF attachment support via `Attachment`.
The supplied key is SEND-ONLY scoped (cannot read /domains) — correct least privilege.
`RESEND_FROM_EMAIL` is currently `onboarding@resend.dev`, which only delivers to the Resend
account owner — set it to an address on a VERIFIED domain before relying on this in prod.

## PRICING / CREDIT SYSTEM — PHASES 0 + 1 IMPLEMENTED 2026-09-22 (1,504 tests green)
Done: `core/plans.py` PLAN_MATRIX (single source of truth), TenantPlan free/pro/max/custom with
legacy enum aliases + `normalize_plan()`, Alembic `0002_plan_rename_and_max_lobs`, signup-blocker
fix, `0`=use-plan-default sentinel, live-state campaign counting, LOB metering (`max_lobs` +
counter + gate on LOB create), custom-tier floor guard in admin_tenants, annual Stripe price ids,
`POST /billing/custom-quote`. Docs updated: multi-tenancy / data-models / api-endpoints /
STRIPE_SUBSCRIPTIONS_SETUP / .env.example.
PHASE 2 DONE 2026-09-22 (1,526 tests green): `core/credit_costs.py` price registry (6 credits =
one contact end-to-end), `TenantCreditBalance` + migration `0003` with `SELECT..FOR UPDATE`
(closes ELR-009b's sum-then-check race), metering wired at ALL 10 choke-points, monthly
`credit_refill` scheduler job (1st, 00:05), top-up flow (`POST /billing/credits/topup` +
`create_one_time_checkout` + webhook grant guarded by ProcessedStripeEvent),
`GET /credits/balance` + `/credits/price-list`.
Key semantics to preserve: GATE (`check_credit_budget`, raises 402, runs BEFORE work) vs METER
(`meter()`/`spend()`, never raises, runs AFTER). Allowance spent before top-ups; overage goes
NEGATIVE not clamped; no rollover; top-ups never expire. AI actions are charged only when the AI
path actually succeeds — the template/rule-based fallbacks are free.
PHASE 3 DONE 2026-09-22 (1,557 tests green): `api/deps/features.py` (require_feature dependency /
ensure_feature / has_feature) returning **402 with a STRUCTURED body** so the frontend can tell a
feature gate from an exhausted credit balance (both are 402); 11 routers gated at mount in
`api/router.py`, 6 partial gates in endpoint bodies; `services/send_quota.py` as the second meter,
wired as CHECK 0 of `unified_send_gate()` + composite index `idx_outreach_tenant_sent`
(migration `0004`); `GET /credits/balance` now returns both meters.
Two deliberate choices to preserve: `POST /visitors/track` and `/visitors/pixel.js` are PUBLIC and
must never 402 (unentitled plans get 200 + `tracked:false`, event dropped) — a 402 there shows up
as a console error on the CUSTOMER's website. And the send-quota check FAILS OPEN: a counting bug
must not stop a paying customer's campaign; the per-mailbox daily limit still bounds it.
PHASE 4 DONE 2026-09-22 (1,585 tests green; frontend tsc + build clean): `GET /billing/usage`
(one call = plan + both meters + resource counts + `features` + near_limit flags),
`components/usage-meters.tsx` on the dashboard, `components/plan-usage-panel.tsx` on billing
(upgrade w/ annual toggle, credit top-up blocks, and the deferred 1.6 custom-plan configurator),
`hooks/use-plan-features.ts`, feature-aware sidebar nav, and a full rewrite of the public
pricing page + documentation/terms plan tables (they still advertised a $49 Starter tier,
"self-hosted" and a 14-day trial that no longer exist).
`tests/unit/test_pricing_page_parity.py` parses PricingCards.tsx and FAILS if any advertised
number or price drifts from PLAN_MATRIX — that page is the one place a mismatch costs money
in both directions.
Two frontend rules to preserve: `usePlanFeatures().has()` FAILS OPEN while loading (a flash of
a nav item beats hiding a paid feature), so anything that STARTS work on a feature — pollers,
sockets — must wait on `.ready` or it fires one gated 402 on mount. And the gate is cosmetic:
`api/deps/features.py` is the enforcement.
BUG FIXED during Phase 4: migration 0002 backfilled `max_lobs=1`, and since a positive value is
an explicit override that capped every existing MAX tenant at 1 LOB instead of 25. New limit
columns must default to 0 ("use the plan"). Regression test added.
PHASE 5 DONE (verified 2026-09-23: full suite 1,642 passed): `security/test_credit_concurrency.py`
(parallel spends cannot overdraw), `security/test_credit_tenant_isolation.py`,
`security/test_feature_gate_coverage.py`, `integration/test_feature_gate_routes.py` (402/200 matrix),
`integration/test_plan_rename_migration.py`. The 1.6 custom-plan configurator shipped in Phase 4
(`plan-usage-panel.tsx`).
COMMITTED 2026-09-23 on branch `feature/credit-system-pricing` (local only, not pushed, no PR yet).
NEXT: push + PR to master, then resume the Supabase migration (still blocked on credentials).
Full plan: `Plan_Credit_System_And_Pricing.md`. Shareable version:
https://claude.ai/code/artifact/6a4d0abf-596b-481c-a5b1-e4dab9634ce4
Free $0 / 300 cr · Pro $99 / 6,000 cr · Max $299 / 25,000 cr · Custom (quoted). Credits meter
data+AI only; email sends are a separate flat quota. 1 credit ≈ $0.01 retail, 6 credits = one
contact end-to-end. 4 open decisions in §10 of the plan.
NO tier is unlimited on ANY axis (user decision 2026-09-22). Max = 1,000 mailboxes / 50 seats /
25 LOBs; above any of those is the Custom tier, floored at Max's numbers. Custom limits read from
the existing per-tenant `Tenant` limit columns, not the plan matrix.
Because every limit is now a positive integer, the sentinel fix SIMPLIFIES: `0` means only
"not included", the `0 == unlimited` branch in plan_limits.py is deleted, and the
`plan == ENTERPRISE: return` early-exit goes too. No -1 sentinel, no nullable migration.
NEW PLUMBING: LOBs are not a metered resource today — no `Tenant.max_lobs` column and no `lobs`
key in RESOURCE_COUNTERS/RESOURCE_LIMITS. Count rows in `lines_of_business` (an instance table —
many LOBs may share one lob_type), distinct from TenantLOBAssignment which gates the 6 types.
BLOCKER found: `tenant_service.create_tenant_for_signup()` assigns max_mailboxes/contacts/
campaigns/leads = 0, and `plan_limits.py` reads 0-on-starter as a hard 403 — so self-signup
tenants cannot create anything today. Must be fixed before any Free tier ships.
Also: `credit_metering.record_usage()` is wired at exactly ONE call site (`sms.py:64`) —
the ledger exists but nothing writes to it.


## LOCAL OFFLINE RUN (set up 2026-09-22) — works with no network, no DB server
Start backend:  `cd backend && venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000`
Start frontend: `cd frontend && npm run dev`   ->  http://localhost:3000
Login: `admin@example.com` / `LocalDev#2026` (super_admin, local only)

- `.env` (root, gitignored) — `APP_ENV=DEV`, `DEV_DB_TYPE=sqlite`, all providers on `mock`,
  no SMTP / Stripe / Sentry keys. DB = `backend/data/ra_agent.db` (backup: `.bak-20260922`).
- Tenant #1 (Exzelon) had to be seeded by hand: the legacy `main.py` DDL block inserts it with
  `NOW()`, which SQLite has no function for, so the insert silently warned and skipped. Postgres
  DOES have `NOW()`, so this does not block the Supabase migration — but the same block's
  `SHOW COLUMNS` / `INFORMATION_SCHEMA` / backtick-quoted `` `key` `` statements are MySQL-only
  and will warn on Postgres too. Relevant to ELR-026b (retire that block into Alembic).
- `frontend/next.config.js` — CSP `connect-src 'self' https:` blocked the http://localhost:8000
  API from the :3000 page (prod is same-origin behind nginx, so it never showed there). Added a
  dev-only widening gated on `NODE_ENV !== 'production'`; shipped policy unchanged. UNCOMMITTED.
- KNOWN BUG (pre-existing, blocks offline lead sourcing): `lead_sourcing.py:505,516` calls
  `adapter.fetch_jobs(..., limit=, tuning=)`, but `MockJobSourceAdapter.fetch_jobs` (and the
  `base.py` abstract signature, and several other adapters) accept neither -> `TypeError` on
  every scheduled run. Only real adapters like TheirStack have the newer signature.


## PHASE 2 progress (branch feature/elr-phase2-enterprise, stacked on phase1)
- [x] ELR-029 — tax Decimal HALF_UP (compute_tax_cents) + BILLING_DEFAULT_CURRENCY config
- [x] ELR-022 — webhook handles charge.refunded (→REFUNDED + negative PaymentRecord), payment_failed (→OVERDUE), dispute (→note). New InvoiceStatus.REFUNDED + enum migration
- [x] ELR-023 — tenants.billing_suspended flag + migration; require_tenant_id 402s suspended tenants; scheduler suspends after BILLING_SUSPEND_AFTER_DAYS_OVERDUE (14) grace + un-suspends when settled; immediate clear on payment
- [x] ELR-028 — CI security-scan job (pip-audit + bandit + npm audit, report-only)
- [x] ELR-024 — GDPR /gdpr/export (Right-to-Access) + /gdpr/erase (Right-to-Erasure: anonymise PII, keep rows, suppress, audit); tenant-scoped, admin-gated; api-endpoints.md updated
- [ ] ELR-030 — immutable issued invoices (credit-note flow) — deferred, needs design
- [x] ELR-027 — access-token jti + logout revocation (token_blacklist Redis/memory); get_current_user rejects revoked. (permission cache = perf follow-up)
- [x] ELR-030 — issued invoices immutable (override draft-only)
- [x] ELR-021 — full Stripe Subscriptions: SubscriptionRecord model, StripeGateway sub methods, /billing/subscription/{checkout,cancel} + GET, webhook customer.subscription.* sync + tenant plan sync, deploy/STRIPE_SUBSCRIPTIONS_SETUP.md (inert until STRIPE_PRICE_* set)
- [x] ELR-026 — Alembic backbone: fixed env.py (imports ALL models via app.db.models; honors DATABASE_URL env), migrations/versions/0001_baseline.py (create_all-based, matches models), deploy/MIGRATIONS.md, CLAUDE.md updated. Fresh DB=upgrade head, existing prod=stamp 0001_baseline. Legacy main.py block kept as safety net (ELR-026b = retire it later)
- [ ] ELR-020 — SSO — DEFERRED per user ("remind me later")
- [ ] ELR-026b — retire legacy main.py migration block into discrete Alembic revisions (careful follow-up)
- [ ] ELR-025 — CD pipeline (needs VPS/secrets access)

## SESSION_CONTEXT_RETRIEVAL
> Phase 2 STARTED on branch feature/elr-phase2-enterprise (stacked on phase1). Billing-lifecycle
> batch done: ELR-029/022/023/028. NEXT: ELR-024 (GDPR export/erasure). DECISIONS NEEDED before
> ELR-021 (Stripe Subscriptions) + ELR-020 (SSO provider). Phase 1 branch still not PR'd.
>
> Executing Phase 1 of the enterprise-launch remediation on branch
> `feature/elr-phase1-launch-blockers`. Epic 1A (tenant isolation, commit f511bc1) and
> Epic 1B (billing safety, commit 72597c8) DONE + full suite green (1446 passed).
> NEXT: Epic 1C email compliance (ELR-012 CAN-SPAM address → ELR-014 auto-unsubscribe →
> ELR-013 DKIM [blocked on DNS]) then Epic 1D (ELR-017 Sentry, ELR-018 backups/DR).
> Ledger + statuses in Master_Plan_Enterprise_Launch.md. NOTE: `pip install stripe` was
> needed locally (declared dep, CI has it).

## Phase 1 progress (branch feature/elr-phase1-launch-blockers)
- [x] ELR-007 — tests/security/test_tenant_isolation.py (5 two-tenant tests) — commit f511bc1
- [x] ELR-001..004,006 — cross-tenant read leaks fixed + regression tests — f511bc1
- [x] ELR-005a — ensure_tenant() write-guard on 17 CRUD files (28 sites) — f511bc1
- [x] conftest dual get_db override fix; 2 tests updated for impersonation — f511bc1
- [x] Docs: readiness report + master plan — commit a95790a
- [x] ELR-011 — conftest starter/professional fixtures + plan-limit tests — commit 72597c8
- [x] ELR-008 — Stripe webhook idempotency (ProcessedStripeEvent) + amount/tenant verify — 72597c8
- [x] ELR-009 — credit-budget 402 gate (default OFF) + config ceilings; wired SMS + balance — 72597c8
- [x] ELR-010 — InvoiceSequence counter (gapless, row-locked, seeds legacy) — 72597c8
- [ ] ELR-005b — email_preview/integrations/leads (webhook/pipeline `tenant_id or 1`, per-site review)
- [ ] ELR-009b — wire check_credit_budget into AI/enrichment/validation choke-points + atomic balance row
- [x] ELR-012 — CAN-SPAM address injected into footer (per-tenant + global fallback) at all send sites
- [x] ELR-014 — auto-action unsubscribe: extracted apply_unsubscribe() (suppress+status+CANCEL pending enrollments+audit); fixed autoflush=False double-insert
- [x] ELR-015 — soft-bounce tracker (SoftBounceTracker) escalates after MAX_TEMP_FAILURES + mailbox bounce-rate auto-pause (>5%)
- [x] ELR-016 — suppression uniqueness → (tenant_id,email) composite + best-effort MySQL migration
- [x] ELR-017 — Sentry init in main.py, inert unless SENTRY_DSN set (PII off)
- [x] ELR-018 — backup SHA256 + offsite S3 (Fernet-encrypted) upload behind env vars + deploy/DR_RUNBOOK.md; adds sentry-sdk+boto3
- [x] ELR-005b — email_preview (15) + integrations (4 writes, webhook ref preserved) + leads (create/bulk/import-helper) now use ensure_tenant; also fixed unscoped DealStage lookup in Zapier deal create
- [x] ELR-009b — require_tenant_with_budget dep wired into 5 pipelines + 2 validation + leads enrichment (pre-flight 402 gate, no-op unless enforcement on)
- [ ] ELR-013 — DKIM signing DEFERRED (user publishes 10 GoDaddy DNS records first)
- [ ] ELR-019 — verify/close the (already-green) flaky billing test
- [ ] PHASE 1 nearly complete → open PR after final green (per user: hold PR for now)

## Blockers / Notes
- ELR-013 (DKIM signing) is blocked on publishing the 10 pending GoDaddy DKIM DNS records
  (see memory/dkim-dns-records.md) — never emit a signature for an unpublished domain.
- ELR-009 (credit enforcement) should ship behind a per-tenant `credit_enforcement_enabled`
  flag (default off) to avoid breaking live pipelines.
- Land ELR-011 test net BEFORE the billing refactors (ELR-008/009/010).
- Phase 1 (M11) is the only hard gate to charge customers; M12/M13 can follow post-launch.
