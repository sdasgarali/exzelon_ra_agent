# API Endpoints — Neuraforz RA Agent

> Referenced from: `CLAUDE.md` — Read this when adding/modifying API endpoints or understanding available routes.

## Core CRUD Endpoints (via `api/router.py`)

All endpoints are mounted under `/api/v1`.

| Prefix | File | Purpose |
|--------|------|---------|
| `/auth` | `auth.py` | Login, signup, verify email, resend verification, refresh token |
| `/leads` | `leads.py` | Lead CRUD, bulk operations |
| `/contacts` | `contacts.py` | Contact CRUD, bulk operations, unsubscribe, `POST /reset-test-data` (super_admin — clears outreach/enrollment/suppression for is_test contacts) |
| `/clients` | `clients.py` | Client/company CRUD, backfill-timezones |
| `/mailboxes` | `mailboxes.py` | Mailbox CRUD, health check |
| `/campaigns` | `campaigns.py` | Campaign CRUD, sequence steps, enrollment, schedules |
| `/inbox` | `inbox.py` | Unified inbox, threads, reply, mark-read |
| `/deals` | `deals.py` | Deal CRUD, pipeline (Kanban) view, stats. **Claim queue**: `POST /{id}/claim` (BDM/Recruiter self-pull of an unclaimed deal), `/{id}/unclaim` (claimer or admin), `/{id}/assign` (admin → owner=a BDM/Recruiter). `GET /deals` filters: `stage_id`, `value_op/value_val[/2]`, `probability_op/probability_val[/2]`, `created_from/to`, `claimed_by` (id\|unclaimed\|me), `search`, `mine`. Deal dict adds `claimed_by{name,initials}`, `owner`, `is_unclaimed`, `age_days`. New unclaimed deals are forwarded to reps via `services/deal_notifications.py`; assigning a deal to a user notifies that assignee (in-app + email) via `notify_deal_assigned`, gated by the assignee's `notify_inapp_enabled` / `notify_email_enabled` toggles. **Deal detail 360**: `GET /{id}` also returns `job` (via contact→lead), `resource_pool` {external_ref, ats_url}, `candidate_count`; `GET/POST/PUT/DELETE /{id}/candidates[/{cid}]` (DealCandidate submissions: submitted→reviewed→sent_to_client→placed/rejected); `GET /{id}/messages` (mail chain: OutreachEvent+InboxMessage merged, chronological). |
| `/settings` | `settings.py` | App settings, role permissions |
| `/users` | `users.py` | User management, role assignment. `POST /users` is **super_admin only** (one user per tenant) |
| `/roles` | `roles.py` | Role management (super admin). GET list (built-in + custom); POST/PUT/DELETE custom roles. Per-tenant; writes require an impersonated tenant. Built-ins protected. |
| `/pipelines` | `pipelines.py` | Pipeline stage execution (sourcing/enrichment/validation/outreach). `POST /lead-sourcing/run?max_leads=10..5000` = the most jobs the run FETCHES from all job APIs together (strict fetch budget; omitted = `lead_sourcing_max_leads_per_run` default, 0 = uncapped); `GET /lead-sourcing/run-options` = default, `min_leads` (10), `max_leads_limit` (5000), `affordable_leads` for the run dialog. `PUT /lead-sourcing/default-max-leads` `{max_leads: int|null}` saves/clears the workspace default from the Run dialog's "use this number for every run" tick box (pipelines→lead_sourcing read_write, tenant required — no Source Tuning access needed). Run rows carry `requested_max_leads`/`fetch_limit`/`jobs_fetched`/`stopped_reason` (`max_leads_reached`|`fetch_limit_reached`|`credits_exhausted`)/`leads_not_saved`. |
| `/warmup` | `warmup.py` | Warmup profiles, DNS checks, blacklist monitoring |
| `/webhooks` | `webhooks.py` | Webhook subscription CRUD |
| `/integrations/api-keys` | `integrations.py` | API key CRUD (admin, tenant-scoped). Create takes `scopes` (`read`\|`write`\|`admin`) + optional `expires_in_days`; key shown once. Scopes enforced for every `X-API-Key` request — see `CLAUDE_REFERENCE/mcp-connector.md`. No key can manage keys. |
| `/dashboard` | `dashboard.py` | KPI tiles, funnel, trends, per-tab tables. **Metric sources are load-bearing — do not change without reading this.** `/kpis` mixes windows on purpose: `total_companies_identified` / `total_leads` are **last 30 days** (by `posting_date`) and `emails_sent` / `emails_bounced` / `emails_replied` are **last 30 days** (by `sent_at`), while `total_contacts` and `total_valid_emails` are **all-time**. Each tile states its own window in the UI. `total_valid_emails` counts `contact_details.validation_status` case-insensitively — **not** `email_validation_results`, which is a raw provider-response log with no `tenant_id` that is never restamped on re-validation (a date-windowed count of it decayed to 0 while contacts stayed valid). The reply key is `emails_replied`, never `total_replied`. `/stats` and `/trends` are all-time and tenant-scoped; the frontend funnel reads `/stats` end-to-end so every step shares one window. |

## Extended Endpoints

| Prefix | File | Purpose |
|--------|------|---------|
| `/auth/signup` | `auth.py` | Self-service signup (creates tenant + admin user, sends verification email). Body requires `accept_terms: true` (else **400** "You must accept the Terms of Service and Privacy Policy"); records `users.terms_accepted_at` + `terms_version` (= `TERMS_VERSION`). Optional `business_type` (`staffing` default · `rcm` · `software_dev` · `ai_services` · `digital_marketing` · `custom`) creates the tenant's default LOB + `TenantLOBAssignment` in the same commit (CR-003); `custom` requires `target_customers` (3–200 chars, normalised), which becomes that LOB's news-signal queries. Email verification then starts a one-off background intent scan for non-staffing types (`intent_signal_monitor.start_first_scan_for_tenant`, credit pre-flight). |
| `/settings/company-profile` | `settings.py` | Admin, tenant-scoped `GET`/`PUT` of the workspace name/website/industry/**company_address** (trimmed; blank clears). The address is required by the send gate for outreach (CAN-SPAM, `NO_POSTAL_ADDRESS`). |
| `/auth/me/notification-preferences` | `auth.py` | **Self-service** (any active user) `PATCH` of own notification master toggles `notify_inapp_enabled` / `notify_email_enabled` (partial — only provided fields change). Surfaced on `/dashboard/profile`. |
| `/settings/notifications/sender` | `settings.py` | Per-tenant notification **sender** config (admin). `GET` returns email/name/host/port/user/security + `password_set` + `effective_source` (tenant\|global\|none) — never the password. `PUT` upserts (password Fernet-encrypted; blank keeps existing; requires tenant). `POST /settings/notifications/sender/test` sends a test email. Two-segment path avoids the `/settings/{key}` catch-all. Backed by `services/system_mailer.py`. Settings UI tab "11. Notifications". |
| `/auth/verify` | `auth.py` | Email verification via JWT token |
| `/auth/resend-verification` | `auth.py` | Resend verification email (200 always, prevents enumeration) |
| `/analytics` | `analytics.py` | Team leaderboard, campaign comparison, revenue metrics, cost tracking |
| `/icp` | `icp_wizard.py` | ICP generation + profile CRUD |
| `/leads/ai-search` | `lead_search.py` | Natural language lead search |
| `/saved-searches` | `saved_searches.py` | Saved search/smart list CRUD + execute |
| `/sequence-generator` | `sequence_generator.py` | AI email sequence generation |
| `/crm-sync` | `crm_sync.py` | Manual CRM sync trigger + history |
| `/deals/{id}/tasks` | `deal_tasks.py` | Deal task CRUD + my-tasks |
| `/spam-check` | `spam_check.py` | Email spam score checking |
| `/tracking-domains` | `tracking_domains.py` | Custom tracking domain CRUD + verify |
| `/gdpr` | `gdpr.py` | GDPR data-subject rights (admin, tenant-scoped): `GET /gdpr/export?email=` (Right-to-Access — all PII: contacts, outreach events, inbox, visits, suppression status); `POST /gdpr/erase {email}` (Right-to-Erasure — anonymises contact PII, keeps rows for FK integrity, suppresses the address, audits; requires impersonated tenant) (ELR-024) |
| `/public/site-info` | `public.py` | **No auth**, rate-limited 120/min, `Cache-Control: public, max-age=300`. Returns `{support_email, privacy_email (falls back to SUPPORT_EMAIL), legal_entity_name, legal_address, legal_jurisdiction, terms_version, payments_enabled}` from config. `payments_enabled` = `BILLING_ENABLED` and `STRIPE_SECRET_KEY` and a Pro monthly price (`STRIPE_PRICE_PRO`) — same conditions as subscription checkout. Consumed by `frontend/src/lib/site-info.ts` (legal pages, footer, billing buttons). |
| `/marketing/events` (POST) | `marketing.py` | **No auth**, rate-limited 120/min, returns 204. Collector for marketing-site analytics (landing CRO, CR-002): allow-listed events, UUID `session_id`, path must start with `/` (query/fragment stripped), referrer reduced to host. Requests whose User-Agent looks like a bot/headless browser (crawlers, Lighthouse, Playwright) get 204 but are **not stored**. Client: `frontend/src/lib/marketing-analytics.ts` + `components/marketing/MarketingAnalytics.tsx` (mounted in the marketing layout; honours DNT/GPC). |
| `/marketing/metrics` (GET) | `marketing.py` | **Super admin only**. `?days=1..365&path=/`. Sessions = distinct sessions with a page_view of `path`; `cta_click_through_rate` = sessions with ≥1 CTA click / sessions; `visit_to_signup_rate` = sessions with signup_complete / sessions (signups attributed only to sessions that viewed `path`); plus clicks by position, scroll-depth sessions (25/50/75/100), sessions by device. UI: `/dashboard/site-analytics`. |

> **Public API reference:** `/api/docs` (Swagger), `/api/redoc`, `/api/openapi.json` are public and
> exempt from the API CSP (they load bundles from cdn.jsdelivr.net). `admin_tenants` and `backups`
> are mounted with `include_in_schema=False` so platform-ops routes are not published; they are
> still served and role-gated.
>
> **Plan gating (Phase 3):** several routers are mounted in `api/router.py` with
> `dependencies=[Depends(require_feature(...))]` and return **402** with a structured body
> (`{code: "feature_not_in_plan", required_plan, ...}`) for plans that don't include them:
> warmup, automation, webhooks, crm_sync, roles, analytics, email_preview, icp_wizard,
> sequence_generator, backups, dfy. Partial gates live in the endpoint bodies — analytics
> `/forecast`, integrations `/resource-pool/attribution[/export]`, leads `/intent-scores`,
> lob `/{id}/intent-signals[/run]`, visitors `""`/`/stats`. `POST /visitors/track` and
> `/visitors/pixel.js` stay PUBLIC by design (see `CLAUDE_REFERENCE/multi-tenancy.md`).

## Admin & Billing Endpoints

| Prefix | File | Purpose |
|--------|------|---------|
| `/admin/tenants` | `admin_tenants.py` | Super admin tenant management (list, detail, update, deactivate, impersonate, branding, features, LOB assignments). GET/PUT `/{id}/lob-assignments` for tenant LOB type control |
| `/billing` | `billing.py` | Invoice CRUD, bulk generation, mark-paid, PDF download, Stripe checkout, webhook, stats, tenant self-service. **Subscriptions (ELR-021)**: `POST /billing/subscription/checkout {plan?, annual?}` (Stripe subscription-mode Checkout → checkout_url; `annual:true` picks the yearly price. Rejects `free` (nothing to pay) and `custom` (invoiced by contract). Needs `STRIPE_PRICE_{PRO,MAX}[_ANNUAL]` — see `deploy/STRIPE_SUBSCRIPTIONS_SETUP.md`), `POST /billing/custom-quote {mailboxes?, credits_per_month?, sends_per_month?, campaigns?, notes?}` (records a Custom-plan request; every supplied axis must **exceed** Max's number or 400s, audit-logged), `GET /billing/usage` (**the usage screen's single source** — plan + both meters + resource counts + the tenant's `features` list + `near_limit` flags + `upgrade_options` (every self-serve tier above the current plan with prices/credits/sends/limits from `PLAN_MATRIX` — the Billing plan picker reads it, never hardcoded), deliberately one call so four views cannot disagree mid-render), `POST /billing/credits/topup {blocks}` (one-time Stripe Checkout for credit blocks — $10/1,000 by default, paid plans only; credits are granted by the `checkout.session.completed` webhook **only when `payment_status == "paid"`** (delayed methods grant on `checkout.session.async_payment_succeeded`; a top-up lot with the same session id blocks a double grant), never at checkout time, so an abandoned payment credits nobody, and the `ProcessedStripeEvent` guard stops a retried webhook granting twice), `GET /billing/subscription` (status), `POST /billing/subscription/cancel` (cancel at period end). Webhook syncs `customer.subscription.*` + refunds/failed-payments/disputes into `subscriptions` + invoices; suspends on non-payment (ELR-023). |
| `/activity` | `activity_log.py` | Login history, 24h stats, auth audit, active users, my-login-history, unlock user (Super admin except my-login-history) |

## Feature Endpoints

| Prefix | File | Purpose |
|--------|------|---------|
| `/onboarding` | `onboarding.py` | 6-step onboarding status (auto-detected), dismiss, reset |
| `/reply-macros` | `reply_macros.py` | Reply macro CRUD + usage tracking |
| `/notifications` | `notifications.py` | Notification center (list, unread-count, mark-read, mark-all-read) |
| `/calendar` | `calendar.py` | Calendar booking CRUD + stats |
| `/credits` | `credits.py` | `GET /credits/usage` (paginated ledger; filters `usage_type`, `from_date`, `to_date`; each row has `label` + `category`, top-ups are negative rows with category `grant`), `GET /credits/summary` (this month by type, excludes top-up grants), `GET /credits/balance` (**both meters**: credit allowance vs top-up vs total, plus a `sends` block with used/limit/remaining — reads `TenantCreditBalance` and `send_quota`, so it agrees exactly with the 402 gate), `GET /credits/price-list` (what each action costs; the UI must read this rather than hardcoding numbers) |
| `/goals` | `goals.py` | Goal/KPI target CRUD + progress tracking |
| `/visitors` | `visitor_tracking.py` | Website visitor tracking (pixel.js, track endpoint, stats, sessions) |
| `/sms` | `sms.py` | SMS outreach via Twilio (send, status check) |
| `/objections` | `objections.py` | AI objection template CRUD + seed + use-counter |
| `/dfy` | `dfy.py` | Done-For-You setup (domain suggestions, DNS setup, warmup estimates) |
| `/templates` | `templates.py` | Email template CRUD, activate, preview, duplicate, seed-library, import-to-step |
| `/email-preview` | `email_preview.py` | Draft generation, CRUD, approve/reject, batch send, AI rewrite, deliverability score, spam check + AI suggestions, spam fix (13 endpoints) |

## Campaign-Specific Endpoints

| Endpoint | Purpose |
|----------|---------|
| `/campaigns/available-leads` | Leads not in active campaigns with contact counts |
| `/campaigns/from-leads` | Create campaign from selected leads (auto-name, 3-step sequence, mailbox assignment, contact enrollment) |
| `/campaigns/{id}/schedules` | Campaign schedule CRUD (GET list, POST add, PUT update, DELETE remove) |
| `/campaigns/{id}/contact-schedule` | Timezone-aware contact send schedule (East -> West) |
| `/campaigns/{id}/ai-enhance` | LLM-based campaign name/description improvement |
| `/campaigns/{id}/ai-suggest-subjects` | LLM-based subject line generation (5 A/B variants) |

## Reports Endpoints

| Endpoint | Purpose |
|----------|---------|
| `GET /reports/client-analytics` | Per-client KPI breakdown (contacts, leads, sent, replies, bounces, placements, unsubs). Filters: search, industry, client_category, date_from/to. Pagination + export. |
| `GET /reports/campaign-performance` | Per-campaign metrics (denormalized stats + unsub count). Filters: search, status, date range. SQL sort/paginate. |
| `GET /reports/mailbox-health` | Per-mailbox deliverability stats. Filters: search, warmup_status. SQL sort/paginate. |
| `GET /reports/daily-activity` | Time-series sent/opened/replied/bounced. Params: days (7-180), granularity (daily/weekly). Returns series + totals. |
| `GET /reports/contact-engagement` | Per-contact outreach aggregate. Filters: search, client_name, min_emails, has_replied. SQL sort/paginate. |
| `GET /reports/domain-deliverability` | Recipient-domain-level stats. Params: days (7-180). MySQL `SUBSTRING_INDEX` / SQLite `SUBSTR` for domain extraction. |

All reports endpoints require `SUPER_ADMIN`, `ADMIN`, or `OPERATOR` role. All support `export=true` (skip pagination, cap at 10K rows). File: `api/endpoints/reports.py`.

## LOB Endpoints (`api/endpoints/lob.py`)

Reads are open; every write (create/update/delete/set-default/intent-signal run) is **super_admin only** — LOBs are not a customer feature.

| Endpoint | Purpose |
|----------|---------|
| `GET /lob/` | List all LOBs for current tenant |
| `POST /lob/` | Create new LOB |
| `GET /lob/types` | List available LOB types with metadata |
| `GET /lob/business-type` | Current tenant's default business type, `target_customers`, `can_change`, `change_deadline`, `reason` (CR-003) |
| `PUT /lob/business-type` | Tenant admin switches business type: allowed within 7 days of signup and before the first `lead_sourcing` JobRun (COMPLETED/RUNNING); the first scan on verify doesn't count. Super admin unbound. Resets the default LOB to the new type's defaults, swaps only that `TenantLOBAssignment`, 409 if another LOB already has the type, audit `change_business_type`. Leads are kept. |
| `GET /lob/column-config/{lob_type}` | Per-LOB column configuration for leads table UI |
| `GET /lob/{lob_id}` | Get LOB details |
| `PUT /lob/{lob_id}` | Update LOB |
| `DELETE /lob/{lob_id}` | Soft-delete (archive) LOB |
| `POST /lob/{lob_id}/set-default` | Set LOB as tenant default |
| `GET /lob/{lob_id}/intent-signals` | Returns configured + available intent signals for a LOB with status |
| `POST /lob/{lob_id}/intent-signals/run` | Manually trigger intent engine for a specific LOB, returns summary |

## Settings — LOB Lead Sources Tab

Settings key `lob_lead_sources` tab includes:
- `google_places_api_key` — Google Places API key
- `crunchbase_api_key` — Crunchbase API key
- `builtwith_api_key` — BuiltWith API key
- `github_token` — GitHub personal access token
- `automation_intent_signals_enabled` — Enable/disable scheduled intent signal jobs

Test-connection providers: `npi_registry`, `google_business`, `crunchbase`, `builtwith`, `github_org`, `pagespeed`

## Contract changes — MCP phase 2 tenant fixes (2026-10-07)

| Endpoint | Change |
|---|---|
| `POST /campaigns/{id}/contacts` | 400 `{message, invalid_contact_ids (≤20), invalid_count}` if any id is foreign/missing; nothing enrolled. `enroll_contacts` result adds `foreign`. |
| `POST /inbox/reply` | 400 before sending if recipient suppressed, contact unsubscribed, thread `do_not_contact`, or the send gate (`is_reply=True`) blocks; `ensure_tenant` runs first. |
| `POST /leads/bulk/outreach`, `POST /leads/{id}/outreach` | Admin/BDM only. Mailboxes, contacts, template, gate scoped to the lead's tenant. Preview lists only the tenant's connected mailboxes. |
| `POST /outreach/send-emails`, `/run-mailmerge`, `/check-replies` | Run under the caller's tenant (pipelines refuse without one). |
| `GET /validation/results[/{email}]`, `/stats/summary` | Limited to emails of the caller's tenant's contacts (super admin w/o tenant: global). |
| `GET /deliverability/health-summary` | Real scores; adds `failed_connection_count`, `untested_connection_count`, `healthy_count`, `blacklisted_count`, `dns_unchecked_count`. Mailbox `/health` adds `connection_status`, 0 when failed. |
| Mailbox responses | `can_send` false when `connection_status == "failed"`; `recovering` is a valid `warmup_status` (not client-settable). `/mailboxes/stats` capacity excludes failed connections. |
| `/warmup/*` by id, alerts, analytics, peer history, export | 404 for another tenant's mailbox/alert. `POST /warmup/assess` assesses only the caller's tenant. |
| `GET /contacts/stats` | `linked_to_leads` tenant-scoped; `by_priority`/`by_validation` keys are enum values (`p1_job_poster`, `valid`). |
| `POST /saved-searches/{id}/execute` | Tenant-scoped (NL path), no longer 500s; allowed for read API keys. |
