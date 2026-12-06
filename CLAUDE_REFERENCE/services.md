# Services — Neuraforz RA Agent

> Referenced from: `CLAUDE.md` — Read this when working on any backend service or understanding system behavior.

---

## Campaign Engine (`services/campaign_engine.py`)

Multi-step email sequence processor:
- Processes campaign queue every 2 minutes (scheduler job)
- Supports email, wait, and condition (if/then branching) steps
- A/B testing with weighted variant assignment + chi-squared auto-optimize
- Spintax text variation (`{option1|option2}`) with nested pattern support
- Round-robin mailbox selection from campaign's assigned mailboxes
- Handles replies, bounces, and unsubscribes per campaign contact
- **Per-contact timezone-aware send windows**: `_is_within_send_window()` checks contact's timezone (from `ContactDetails.timezone`), falls back to campaign timezone
- **Smart send scheduling**: `_advance_to_next_step()` uses `calculate_optimal_send_time()` to schedule next email at optimal local business hours (9-11 AM = best)
- **Preview mode**: When `campaign.preview_mode=True`, generates OutreachDraft records instead of sending
- **Lead-selection creation**: `POST /campaigns/from-leads` auto-generates campaign name, 3-step sequence, assigns all active mailboxes, enrolls contacts
- **Step modal template integration**: Sequence tab step modal loads templates via `templatesApi.list()`, grouped dropdown (Outreach/Follow-up) with active templates starred. Auto-loads active template matching current tenant's industry

---

## Unified Inbox (`services/inbox_syncer.py`)

Centralized reply management:
- Syncs OutreachEvents into inbox_messages table
- Thread grouping via Message-ID chain or email+subject hash
- AI sentiment analysis on received messages (rule-based + LLM fallback)
- AI reply suggestions from conversation context
- Category labels: interested, not_interested, ooo, question, referral, do_not_contact

---

## AI Sales Agent (`services/ai_sales_agent/`)

Autonomous, policy-constrained AI layer governing all outbound sends and reply handling:

| Component | File | Purpose |
|-----------|------|---------|
| Orchestrator | `orchestrator.py` | Two entry points: `orchestrate_send()` (gates outbound), `orchestrate_reply()` (classifies inbound). Wired into campaign_engine + ai_reply_agent_service |
| Policy Engine | `policy_engine.py` | Deterministic rules: send policy (INVALID_EMAIL, UNSUBSCRIBED, INACTIVE, NEGATIVE_REPLY), reply policy (LOW_CONFIDENCE, DESTRUCTIVE_ACTION), content policy (spam score, similarity, length). 15 configurable defaults, per-tenant overrides |
| Scoring Engine | `scoring_engine.py` | Lead scoring (hiring signals, company size, industry, salary, web presence), engagement scoring (replies, clicks, opens -> cold/warm/hot/dead), composite score (40% lead + 40% engagement + 20% priority) |
| Reply Intelligence | `reply_intelligence.py` | 2-tier classification: LLM first -> keyword fallback. Intent categories: interested, objection, question, ooo, unsubscribe. Next-best-action planner (rule-based) |
| Send Decision | `send_decision.py` | Combines policy + content + scoring into structured go/no-go decision with reason codes |
| Prompt Registry | `prompt_registry.py` | Named, versioned prompt templates (reply_classification, reply_draft, next_best_action, personalization_plan) |
| Context Builder | `agent_context.py` | Aggregates contact, lead, company, campaign, history, scores into unified context dict |
| Draft Intelligence | `draft_intelligence.py` | Personalization planning per step number (angle, tone, hooks, CTA type) |
| Learning Engine | `learning_engine.py` | Records send outcomes to automation_events, queries campaign performance stats |
| Schemas | `ai_schemas.py` | `SendDecision`, `PersonalizationPlan`, `InteractionSummary` |

---

## CRM Deal Pipeline (`api/endpoints/deals.py`)

Kanban-style deal tracking:
- 7 default stages (New Lead -> Won/Lost), auto-seeded on startup
- Pipeline view grouped by stage for frontend Kanban board
- Deal stats: win rate, avg deal size, pipeline value
- Activity timeline per deal

### System / Notification Mailer (`services/system_mailer.py`)
- `send_system_email(db, tenant_id, to, subject, html, attachments=None, reply_to=None)` — the tenant-aware transactional sender for ALL system mail. Now provider-backed (`adapters/transactional/`): **Resend** or SMTP per `SYSTEM_MAIL_PROVIDER`, with a tenant's own SMTP always winning (deal notifications, email verification, password resets). Resolves a **per-tenant** sender from `tenant_settings` (keys `notification_sender_email`/`_name`, `notification_smtp_host`/`_port`/`_user`, `notification_smtp_password_enc` (Fernet), `notification_smtp_security` = starttls|ssl); falls back to global `settings.SMTP_*`; skips (returns False) if neither is set. `_smtp_send()` handles STARTTLS (587) and implicit SSL (465). `send_test_email()` powers the Settings "Send test" button. Configured via `PUT /settings/notifications/sender`.
- **OAuth keepalive** (2026-10-12): `oauth_helper.refresh_idle_oauth_tokens()` refreshes every active OAuth2 mailbox weekly (scheduler job `oauth_keepalive`, Sun 03:30 UTC). Microsoft expires a refresh token after 90 days unused (AADSTS700082); idle mailboxes used to die silently. A token that can't refresh marks the mailbox `failed` with a reconnect hint.
- NOTE: M365 mailboxes need **Authenticated SMTP** enabled to use basic SMTP here (e.g. Hr@exzelon.com works; support@exzelon.com returns 535). Otherwise use OAuth (campaign path) or a cPanel SMTP box.

### Deal Notifications (`services/deal_notifications.py`)
- `forward_new_deal_to_reps(db, deal, tenant_id)` — fans a new **unclaimed** deal out to every BDM/Recruiter (in-app + best-effort email), gated by settings `deal_notify_reps_on_new` / `deal_notify_reps_email`, and per-rep master toggles.
- `notify_deal_assigned(db, deal, assignee, actor, tenant_id)` — on `POST /deals/{id}/assign`, notifies the assignee (in-app + email), gated by the assignee's `notify_inapp_enabled` / `notify_email_enabled`. Skips self-assignment. Best-effort; never raises.

---

## Billing & Invoicing (`services/billing/`)

Complete billing module with invoice lifecycle management:

| Component | File | Purpose |
|-----------|------|---------|
| Invoice Generator | `invoice_generator.py` | INV-YYYY-NNNN numbering, auto-generates monthly, duplicate prevention, tax calculation |
| PDF Generator | `pdf_generator.py` | Professional PDF invoices via reportlab. Stored in `data/invoices/{tenant_id}/` |
| Payment Gateway | `payment_gateway.py` | Abstract interface with StripeGateway and ManualGateway. Factory: `get_payment_gateway()` |
| Billing Mailer | `billing_mailer.py` | 3 email types: new invoice (with PDF), overdue reminder, payment acknowledgement |

Scheduler: `job_generate_monthly_invoices` (1st at 2AM), `job_check_overdue_invoices` (daily 6AM), `job_send_overdue_reminders` (daily 9AM).

Config: `BILLING_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY`, `BILLING_COMPANY_*`, `BILLING_TAX_RATE_DEFAULT`, `INVOICE_*`

---

## Webhook System (`services/webhook_dispatcher.py`)

Event-driven webhook delivery:
- HMAC-SHA256 signed payloads with `X-Webhook-Signature` header
- Events: email.sent, email.opened, email.clicked, email.replied, email.bounced, contact.unsubscribed, campaign.completed, lead.created
- Exponential backoff retry (3 attempts: 1min, 5min, 15min)

---

## Pipeline Pattern (`services/pipelines/`)

Four sequential data-processing stages, each independently executable via API:

1. **Lead Sourcing** — fetch jobs from boards, normalize, 3-layer deduplicate (external_job_id -> employer_linkedin -> company+title+state+city), sub-source tracking. Supports configurable per-adapter tuning (`job_source_tuning` setting), adapter result limit (`pipeline_adapter_limit`), and thread pool size (`pipeline_max_workers`) — all managed via Settings → Source Tuning tab. Exclusion keywords are pushed into upstream queries (JSearch/SerpAPI Google-syntax negatives, Adzuna `what_exclude`) when `push_exclusions_to_query` is on (default), so excluded postings are filtered server-side; the local `filter_excluded()` still runs as a backstop. **Company size/industry gate** (`_apply_company_gate`, helpers in `services/company_filters.py`) runs after dedup: drops confidential/blank employers, companies over `lead_sourcing_max_employee_count` (default 500), and excluded industries (IT/staffing/government, `lead_sourcing_excluded_industries`). Missing industry/size is filled by a bounded, cached Groq LLM step (`company_enrichment.resolve_company_metadata_batch`); unknown size/industry is never dropped. When `company_firmographic_provider=apollo`, that resolver first runs an authoritative **firmographic** lookup — Apollo `/organizations/enrich` **by domain** (`services/company_firmographics.py`) — to fill company **SIZE**, which the free LLM cannot determine reliably. It is paid (bounded by `company_firmographic_max_lookups`, cost category `firmographic`), needs a domain (name lookups return nothing), and is NEVER invoked on the `free_only` pre-enrichment gate path. Backfill existing companies/leads with `scripts/backfill_company_size.py` (Groq domain-guess → Apollo → persist to ClientInfo + leads). Drop reasons surface in run `counters_json` (`excluded_confidential`/`excluded_too_large`/`excluded_industry`/`enriched_companies`). Records per-source cost via `cost_tracker.record_pipeline_cost()`.
2. **Contact Enrichment** — discover decision-makers via Apollo/Seamless/Hunter/Snov.io/RocketReach/PDL/Proxycurl. Records per-adapter cost (`category="contact_discovery"`) from `adapter_stats` at end of run.
3. **Email Validation** — verify email addresses before sending
4. **Outreach** — AI-generate email content, enforce rate limits and cooldowns, send (supports `preview_mode`)

**Cost tracking** (`services/cost_tracker.py`): `DEFAULT_PROVIDER_PRICING` (job + contact providers, per-request) and `AI_MODEL_PRICING` (per-1M-token, by model with provider fallback) — both overridable via Settings keys `provider_pricing` / `ai_model_pricing`. `record_ai_cost()` records LLM token cost (`category="ai"`) using the caller's session inside a SAVEPOINT; activated automatically because `get_ai_adapter()` factories attach `_cost_db`/`_cost_tenant_id` to the adapter, and each AI adapter's `_call_api()` calls `self._track_ai_cost()`. All costs surface in `/analytics/costs/per-source`.

---

## Warmup Engine (`services/warmup/`)

Domain reputation management subsystem:
- Peer-to-peer warmup emails between mailboxes
- Auto-reply to warmup emails (AI-generated via Groq)
- DNS checking (SPF/DKIM/DMARC)
- IP/domain blacklist monitoring
- Open/click tracking via pixel and link redirect (endpoints in `main.py`: `/t/{id}/px.gif`, `/t/{id}/l`)
- APScheduler-based automation (`scheduler.py`)

---

## Additional Services (Phase 5)

| Service | File | Purpose |
|---------|------|---------|
| Mailbox Selector | `services/mailbox_selector.py` | Health-aware mailbox selection (score = health*0.4 + quota*0.3 + warmup_age*0.15 + deliverability*0.15). AUTO pool (no explicit campaign mailboxes) is gated to `OutreachRole.auto_outbound` (RA) mailboxes; explicit campaign assignment bypasses the role gate (manual send). Same gate mirrored in `campaign_engine._select_mailbox` + fallback. |
| Mailbox↔User Link | `services/mailbox_user_link.py` | For personal (non-auto_outbound) mailboxes: `map_outreach_role_to_rbac` (BDM→bdm, Recruiter→recruiter, Admin→admin, else recruiter) + `create_or_link_user` (link existing User by email, else create with the given login password). Called by `create_mailbox`; RA mailboxes create no user. |
| AI Lead Search | `services/ai_lead_search.py` | NLP query parsing -> SQL filter dict |
| Spam Checker | `services/spam_checker.py` | 106 trigger words + 6 regex patterns + link/image ratio detection |
| AI ICP Wizard | `services/ai_icp_wizard.py` | AI-generated Ideal Customer Profiles with rule-based fallback |
| AI Sequence Generator | `services/ai_sequence_generator.py` | AI email sequence generation with template fallback |
| CRM Sync Engine | `services/crm_sync_engine.py` | Bidirectional HubSpot/Salesforce sync |
| CRM Auto-Forward | `services/crm_auto_forward.py` | Auto-forward interested inbox replies to CRM |
| IMAP Reader | `services/warmup/imap_reader.py` | Read emulation for warmup |
| LOB Defaults | `core/lob_defaults.py` | Shared LOB_DEFAULT_CONFIGS, LOB_TYPE_META, TENANT_PROMPT_PROFILES (used by main.py seeding, admin_tenants.py provisioning, lob.py type listing, tenant_service signup). Custom self-serve type: `normalize_target_customers`, `build_custom_news_queries`, `custom_lead_source_config` (CR-003) |
| Role Registry | `services/role_registry.py` | Built-in + per-tenant custom RBAC roles (`custom_roles`/`role_label_overrides` settings). `list_roles`/`get_role`/`resolve_base_role`/`create_role`/`update_role`/`delete_role`. Each custom role has a built-in `base_role`; `auth.py`'s `effective_base_role()`/`_role_matrix_config()` resolve custom→base for coarse `require_role` checks and matrix fallback. Guards: immutable built-in keys, no `super_admin` base, can't delete a built-in or an in-use role. Backs `api/endpoints/roles.py`. |

---

## Roadmap Phase Services

| Service | File | Purpose |
|---------|------|---------|
| AI Reply Agent | `services/ai_reply_agent_service.py` | HITL + Autopilot auto-reply |
| Auto-Pause Monitor | `services/auto_pause_monitor.py` | Hourly campaign health check, auto-pause on threshold breach |
| Forecast Engine | `services/forecast_engine.py` | AI-powered deal pipeline forecasting |
| Visitor Tracker | `services/visitor_tracker.py` | Website visitor tracking (JS pixel, page visits, stats) |
| Intent Data | `services/intent_data.py` | Buying intent scoring — `calculate_intent_score()` (v1, flat weights) + `calculate_intent_score_v2()` (LOB-aware, 5 weight profiles, 4-tier: Cold/Warm/Hot/Burning) |
| Intent Engine | `services/intent_engine.py` | Central orchestrator — `run_intent_engine()` runs signal checks + batch LOB-aware score recalculation, stores results in `metadata_json` |
| Intent Signal Monitor | `services/intent_signal_monitor.py` | Trigger-based prospecting — 7 signal types (npi, funding, pagespeed, tech_stack, github, hiring, news), `check_intent_signals()` creates leads from signal matches. `news_event` also runs for `custom` with per-LOB `queries`; `start_first_scan_for_tenant()` = one-off background scan on email verification (CR-003). Note: the daily job-board pipeline (`job_lead_sourcing_run`) runs without a LOB, so type-specific sources run only via this monitor (07:00 UTC) |
| Objection Handler | `services/objection_handler.py` | AI objection handling library (7 system templates) |
| Lead Assigner | `services/lead_assigner.py` | Round-robin lead assignment |
| DFY Service | `services/dfy_service.py` | Done-For-You setup |
| Send Quota | `services/send_quota.py` | The SECOND meter — monthly email allowance, separate from credits because a send's marginal cost is ~$0. Counted from `OutreachEvent` (SENT/REPLIED/BOUNCED), not a counter, so no send path can drift. |
| Credit Metering | `services/credit_metering.py` | **Gate vs meter.** `check_credit_budget()` = pre-flight 402 gate (runs BEFORE paid work). `meter()`/`spend()` = record consumption (runs AFTER; NEVER raises — failing a pipeline after burning a paid API call would cost money and lose the record). `TenantCreditBalance` is the authoritative counter, locked with `SELECT ... FOR UPDATE` (ELR-009b — replaces the old sum-then-check race); `CreditUsage` remains the append-only audit ledger. Allowance is spent before top-ups; overage goes negative rather than clamping, so it stays visible. `spend()` RETRIES on contention (OperationalError/DBAPIError, 5 attempts, jittered backoff) and logs `credit_spend_lost` at ERROR if it finally gives up — swallowing a deadlock silently meant the busier a tenant got, the less we billed them. Monthly refill is lazy on access **and** swept by the `credit_refill` scheduler job (1st, 00:05); both lock the balance row before refilling. Unused allowance does not roll over, but **overspend carries forward** (new allowance = plan + last month's negative balance — 2026-10-12). Gates are **run-sized**: `estimate_run_credits()` in `core/credit_costs.py` (sourcing 50 leads, enrichment leads × max contacts × 3, validation emails × 1, outreach leads × 1, intent scan 10; capped at 1,000) feeds `check_credit_budget(credits_needed=…)` on the pipeline run endpoints; the scheduler uses the non-raising `has_credit_budget()` (`_tenant_can_afford`) before scheduled sourcing / enrichment / validation / intent scans. Endpoints that meter MUST `db.commit()` — `meter()` uses `spend(commit=False)` and `get_db` closes without committing. Prices come from `core/credit_costs.py`. **Top-ups** (2026-09-25): $20 per 1,000 (`CREDIT_TOPUP_BLOCK_*`, deliberately dearer per credit than any plan), paid plans only; each purchase is a `CreditTopupLot` valid `CREDIT_TOPUP_VALIDITY_DAYS` (365). `grant_topup()` adds a lot; `spend()` first lapses the tenant's due lots, then drains soonest-expiry-first; `expire_topup_lots()` is swept daily by the `credit_topup_expiry` job (00:15 UTC). `/billing/usage` returns the offer (`topup`) and `credits.topup_next_expiry` so the UI never hardcodes a price. **Stop-on-empty (2026-11-09):** `affordable_quantity(db, tenant_id, action, share=1.0)` = how many of an action the balance still pays for (None when unmetered / enforcement off / read error → fail open). Lead sourcing uses it to stop the moment credits run out (research steps are not billed in sourcing — `bill_tenant=False` on `resolve_company_metadata_batch` / `resolve_applicant_counts`), and the insert loop stops at the affordable count, re-reading the balance at every 10-lead checkpoint (`stopped_reason=credits_exhausted`). Sourcing's run estimate is `min(max_leads, 50)` leads. |
| AI Key Resolution | `services/adapters/ai_content.py` | `resolve_ai_config(db, tenant_id)` → (provider, model, key). A tenant may bring its own provider/model/key, but a tenant provider or model override is honoured **only with the tenant's own key**; otherwise the platform config is used whole, so a tenant can never route an expensive model onto the platform's key. Used by `get_ai_adapter` and the warmup content generator. |
| Credit-metered actions | various | Every paid call meters: lead sourcing (per stored lead, incrementally at checkpoints), enrichment (only **newly discovered** contacts, not reused ones), validation (provider answers stored), intent scans (+ `lead_sourced` for leads they create), company research (`firmographic_lookup`, 30-day re-research TTL), Apollo database search (`contact_enriched` per result), outreach drafts / AI rewrite / spam-fix (`ai_personalization`), subject & name suggestions and forced summary regenerate (`ai_suggestion`), suggest-reply (`ai_reply`), reply sentiment & reply-agent classification (`ai_classification`, 0.5). Template / rule-based fallbacks stay free. |
| Plan Change | `services/billing/plan_change.py` | **The only way a tenant's plan changes** — `change_plan(db, tenant, new_plan, reason, old_allowance=None)` sets `tenant.plan` and calls `credit_metering.adjust_allowance_for_plan_change()`, which shifts this month's remaining allowance by (new − old): upgrades get the difference immediately; downgrades are lowered but never below 0 and never deeper into existing overage; top-ups untouched; a stale month just refills on the new plan. Used by `subscription_service.upsert_from_stripe` (active/trialing → paid plan; **canceled/unpaid → Free**; past_due keeps the plan while Stripe retries; the end of a superseded subscription is ignored) and the super-admin tenant editor. Does not commit. |
| IP Rotation | `services/ip_rotation.py` | Dedicated IP pool management |
| Email Preview | `services/email_preview_service.py` | Draft generation, AI rewriting, deliverability scoring, approval workflow |

---

## Enterprise Safety & AI Governance

| Service | File | Purpose |
|---------|------|---------|
| Security Headers | `middleware/security_headers.py` | X-Frame-Options, CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy |
| Domain Throttle | `services/domain_throttle.py` | Per-recipient-domain daily send caps (gmail: 30/day, general: 50/day) |
| AI Safety | `services/ai_safety.py` | Prompt injection defense — sanitize inbound email content |
| Content Fingerprint | `services/content_fingerprint.py` | Jaccard similarity on word-level 3-shingles + Shannon entropy |
| AI Schemas | `services/ai_schemas.py` | Pydantic structured output schemas for all AI tasks + JSON parsing |
| AI Audit Logger | `services/ai_audit_logger.py` | Logs every AI decision to automation_events |
| Campaign Safety | `services/campaign_safety.py` | Job idempotency, company-level contact cap, smart pause, sequence fatigue, cross-campaign dedup |
| AI Resilience | `services/ai_resilience.py` | Retry with exponential backoff + provider fallback chain |
| Rate Limiter | `core/rate_limiter.py` | Shared slowapi limiter — auth, pipelines, email-preview, billing, campaigns |
| Job Lock | `core/job_lock.py` | MySQL advisory lock — prevents duplicate job execution across workers |
| State Machine | `core/state_machine.py` | Lead + Campaign status transition validation |
| **Send Gate** | `services/send_gate.py` | Centralized send safety — `unified_send_gate()` runs 11 ordered checks. **Check 0 = monthly send quota** (`services/send_quota.py`) — runs FIRST because it is the only tenant-level check, so a failure makes every per-contact check below it wasted work; skipped for dry_run/reply; FAILS OPEN. All 4 send paths wired. Checks: contact status -> suppression -> email validation -> cooldown -> per-lead limit -> company cap -> sequence fatigue -> domain throttle -> AI orchestrator. **Test contacts** (`is_test=True`) skip checks 4-8 (cooldown, fatigue, caps) like replies do. |

---

## Email Deliverability Services

| Service | File | Purpose |
|---------|------|---------|
| Bounce Handler | `services/bounce_handler.py` | SMTP 5xx auto-suppress + contact INACTIVE |
| ESP Feedback | `services/esp_feedback.py` | Complaint rate tracking, auto-pause on 0.3% threshold |
| AI Personalizer | `services/ai_personalizer.py` | Per-contact AI email rewriting at send time — `personalize_email_for_contact()` uses configured AI adapter to rewrite emails with contact profile data. Controlled by `ai_personalize_emails` and `ai_personalization_prompt` settings. Graceful fallback on failure. |
| Email Humanizer | `services/email_humanizer.py` | Anti-AI detection (burstiness, sentence variation) |
| DKIM Signer | `services/dkim_signer.py` | Optional DKIM for custom SMTP |
| Engagement Tracker | `services/engagement_tracker.py` | Multi-signal scoring (reply > click > pixel) |
| Send-Time Optimizer | `services/send_time_optimizer.py` | US state -> timezone, optimal business-hours windows |
| Rendering Checker | `services/rendering_checker.py` | Email client compatibility warnings |

---

## User Onboarding System

- **Getting Started Widget**: 6-step visual checklist (mailboxes -> leads -> contacts -> validation -> campaigns -> deals)
- **Auto-detection**: Each step checks `COUNT > 0` against tenant's data
- **Per-user dismiss**: `onboarding_dismissed_at` column on User model
- **Interactive Tour**: driver.js spotlight walkthrough (~10 steps), auto-launches on first visit
- **Help button**: Floating `?` button (bottom-right) replays tour
- **Viewer excluded**: Only shows for admin/operator/super_admin
- **Files**: `api/endpoints/onboarding.py`, `components/getting-started.tsx`, `hooks/use-tour.ts`, `lib/tour-config.ts`
