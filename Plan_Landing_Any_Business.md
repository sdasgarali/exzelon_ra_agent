# Plan — Landing page for any business (CR-003)

Status: **APPROVED 2026-12-06** (decisions in §8) · Branch `feature/landing-any-business` (worktree `NeuraLeads__feature_landing-any-business`) · 2026-12-06

## 1. Request (owner, 2026-12-06)

> The hero ("For staffing and recruiting firms…") reads as staffing-only. Show that any kind of business gets its leads easily, smoothly and efficiently. Frame the words so visitors can't walk away without subscribing. Add a graphic of business growth through leads over time. Make it appealing to whoever lands on the page.

Owner decisions (AskUserQuestion, 2026-12-06):

| Question | Decision |
|---|---|
| How broad is the promise? | **Any business + self-serve pick**: broad claim, plus a business-type picker at signup that applies the right setup automatically. |
| Copy angle | **Both**: lead with the gain, then a "what waiting costs you" section. |
| Growth graphic | **Interactive calculator**: the visitor enters their own numbers; the chart projects their timeline. |

This supersedes the audience line in `Plan_Landing_Page_CRO.md` ("staffing & recruiting firms doing BD"). Record it as §10 there when this ships.

## 2. What the product actually does today (verified 2026-12-06)

Every claim on the page must stay true to these facts:

| Business type (`LOBType`) | Lead sources by default (`_default_sources_for_lob_type`) | Live on prod? | Prod evidence |
|---|---|---|---|
| Staffing & Recruiting | Job boards (JSearch, TheirStack) | ✓ keys set | 17 tenants, daily runs |
| Healthcare RCM | NPI Registry, Google Business, hiring signal, news signal | NPI ✓ free · News ✓ free · **Google Places ✗ no key** | 43 NPI + 40 news leads |
| Software development | Crunchbase, BuiltWith, GitHub orgs, hiring + news signal | GitHub ✓ free (60 req/h) · News ✓ · **Crunchbase ✗, BuiltWith ✗** | 33 GitHub + 54 news |
| AI & agent services | Crunchbase, GitHub orgs, hiring + news signal | GitHub ✓ · News ✓ · **Crunchbase ✗** | 1 GitHub + 45 news |
| Digital marketing | Google Business, PageSpeed, BuiltWith, hiring + news signal | PageSpeed ✓ free · News ✓ · **Google Places ✗, BuiltWith ✗** | 56 news |
| Custom ("something else") | Job boards (same as staffing, `use_job_boards` covers `custom`); no signal sources (`_default_signals_for_lob_type("custom") = {}`) | Job boards ✓ · signals ✗ | — |

How leads actually reach an account (corrected 2026-12-06 after reading the code):
- **Daily lead run** (`job_lead_sourcing_run`, `warmup/scheduler.py:464`) calls the pipeline **without a line of business**, so every account gets job-board leads, whatever its type.
- **Type-specific sources run only in the daily intent scan** (`job_intent_signals_daily`, 07:00 UTC, `intent_signal_monitor.check_intent_signals`) for every active line of business. It isn't limited by plan, only by credits: 1 credit per signal checked + 1 per lead. Free = 300 credits a month, so a Free RCM account's 3 signals a day plus its leads last a few days. That's a real taste with an upgrade reason.
- **A manual "run now" in the app** doesn't pass the business type, so it brings job-board leads only.
- So on signup day a non-staffing account sees no type-specific leads until the next 07:00 UTC scan unless we trigger one (A6).

Other facts:
- **Signup creates no line of business.** `create_tenant_for_signup` makes the tenant only. A Staffing line is seeded at the next API start (`_seed_default_lobs`), so a new tenant can briefly have none.
- **One line of business per plan, on every tier** (`max_lobs=1`). Only a super-admin can add or switch one (`admin_tenants.py`, `TenantLOBAssignment`).
- Contact discovery, validation, sequences, inbox, CRM and deliverability are not tied to any line of business (`Multi_LOB_Strategy.md` §1).
- Intent signals are a Max feature (`intent_engine`). Hiring and news signal sources run as lead sources on any tier.

## 3. Conflicts and risks — need owner decisions before build

| # | Issue | Why it matters | Proposed handling |
|---|---|---|---|
| R1 | "Something else" gets job-board leads only, with no signals tuned to what it sells. | "Any business" would be thin for exactly the visitors it targets. | **Slice C:** custom adds a news-signal scan whose queries come from the "Who do you sell to?" answer at signup (news adapter accepts custom queries). No hiring signal for custom: we can't know which job titles signal a need for an unknown offer. Copy says "any business that sells to other businesses". |
| R2 | Non-staffing volume is low: dozens a run, not thousands. Three of the best sources (Google Places, Crunchbase, BuiltWith) need paid keys we don't have. | The hero's "4,000 postings → 30 sends" figure is staffing-only. | Per-type cards list only the sources live today. No volume promise for non-staffing types. Adding paid keys is a separate owner decision (paid services). |
| R3 | Changing business type later is super-admin only. | A visitor who picks wrong at signup is stuck. | Let the tenant admin change the type themselves during the first 7 days or before the first pipeline run (whichever comes first); after that, support handles it. **Decision needed.** Alternative: keep super-admin only and say so on signup. |
| R4 | Loss-aversion copy can drift into invented stats ("you lose $X a week"). | Ground rule: no invented proof. | "What waiting costs" uses mechanics only: buying signals expire, someone else answers first, manual research hours. No percentages or dollar figures we can't source. |
| R5 | The calculator adds client JS to the landing page. | LCP on prod is 1.8 s against a 2.0 s target. | Lazy-load it below the fold (`next/dynamic`, `ssr:false`, IntersectionObserver), hand-rolled SVG chart (no Recharts on the landing page), transform/opacity animation only. Budget: ≤ 8 kB gzip, mobile LCP stays ≤ 2.0 s. |
| R6 | The calculator's outputs could read as a promise. | Same ground rule. | Every input is the visitor's own; defaults are conservative and shown. The output is labelled "Your numbers, not our claim." The only product facts used are real limits: 30 sends per mailbox per day (`DAILY_SEND_LIMIT`), mailboxes per plan, and price per plan from `lib/plan-catalog.ts`. |

## 4. Slices (each one commits separately and runs lint, tests and build)

### Slice A — signup creates the chosen line of business (backend)
- [ ] A1 `SignupRequest.business_type: LOBType | None` (default `staffing` → unchanged for old clients). Add `target_customers: str | None` (≤ 200 chars, custom only).
- [ ] A2 `create_tenant_for_signup` creates the default line of business with `LOB_DEFAULT_CONFIGS[type]` and a `TenantLOBAssignment` in the same transaction (fixes the startup-only seeding gap).
- [ ] A3 For custom: build `lead_source_config` from `target_customers` (news-signal queries + job-board keywords). Requires R1 approval.
- [ ] A4 (if R3 is approved) `PUT /lob/{id}/type` for the tenant admin, allowed only while there has been no pipeline run and within 7 days; audit-logged.
- [ ] A6 **First scan on verification.** When the user verifies their email, run `check_intent_signals(tenant_id, lob_id)` once in the background for a non-staffing type, so their own leads arrive the same day. Metered like the daily scan; failures are logged and never block verification.
- [ ] A5 Tests: signup per type, omitted type → staffing, invalid type → 422, custom without `target_customers` → 422, the line of business is created atomically with the tenant, tenant isolation, A4 window rules. No migration needed (tables exist).

### Slice B — signup UI picker
- [ ] B1 `/signup`: a "What do you sell?" step with 6 options (Staffing & recruiting · Healthcare billing & RCM · Software development · AI & automation services · Marketing agency · Something else → "Who do you sell to?").
- [ ] B2 Pre-selected from `?type=` so each landing card deep-links into signup. Keyboard and screen-reader accessible radio group, 44 px targets.
- [ ] B3 Jest tests; update the Playwright signup spec.

### Slice C — custom business type sources leads (depends on R1)
- [ ] C1 Custom's default signals → `news_event` with `queries` built from `target_customers`. `NewsSignalAdapter.fetch_leads` accepts a `queries` list for `custom`; `intent_signal_monitor._fetch_signal` passes it through. Job boards already run for custom.
- [ ] C2 Verify end to end on a DB copy: a custom tenant runs the pipeline and gets leads.

### Slice D — landing copy and structure
- [ ] D1 **Hero.** H1 + subhead for any B2B business, gain-first. Draft options are in §5 for approval. CTA stays "Start free".
- [ ] D2 Replace the staffing-only hero claim with "Pick your business" chips. Each chip swaps the funnel panel's labels to that type's real sources (data from a typed table that mirrors §2 — a drift test against `lob_defaults.py`, like the plan catalog test).
- [ ] D3 New section **"Built for what you sell"**: 6 cards (5 types + something else), each with where its leads come from (live sources only), who it reaches, a real buying signal, and "Start free as a …" → `/signup?type=…`.
- [ ] D4 New section **"What waiting costs you"** (R4 rules).
- [ ] D5 Generalise staffing-specific copy elsewhere: send gate wording, FAQ, metadata/OG, FAQPage JSON-LD, footer tagline. Keep staffing as one first-class card, not the whole story.
- [ ] D6 "See a run" keeps the synthetic staffing screens, re-labelled as one example. (New screens per type = later, optional.)

### Slice E — interactive growth calculator
- [ ] E1 Inputs (sliders + number fields): mailboxes (1 to the plan maximum), sends per mailbox a day (≤ 30), reply rate %, replies → meetings %, meetings → deals %, average deal value $. Conservative defaults, shown.
- [ ] E2 Output: a 12-week chart of cumulative emails → replies → meetings → deals → revenue, a summary line ("In 12 weeks: ~N meetings, ~M deals, ~$X pipeline"), and the plan cost beside it for payback ("pays for itself after deal #1" only if the maths says so).
- [ ] E3 Accessible: every input labelled, an `aria-live` summary, a data table equivalent, and a static chart under reduced motion.
- [ ] E4 Pure maths in `lib/growth-model.ts` with unit tests (boundaries, zero rates, caps).
- [ ] E5 Lazy-loaded below the fold (R5); budget checked in the build output.

### Slice F — verification and ship
- [ ] F1 Backend pytest (full) · jest · tsc · build · real ESLint (temporary config, as in the polish pass).
- [ ] F2 Lighthouse 12 mobile + desktop locally behind the parity proxy; `shoot.js` at 360/390/768/1024/1280/1440 + reduced motion; 0 overflow; all CTAs "Start free".
- [ ] F3 Playwright signup flow per business type on a DB copy (never the dev or prod DB).
- [ ] F4 Plan §10 + effort workbook (CR-003) + `CLAUDE_REFERENCE` (api-endpoints for A1/A4, services for C).
- [ ] F5 Push / PR / deploy only with owner approval. Re-measure on prod.

## 5. Hero copy options (pick one or edit)

**A — gain-first**
> **Your next customers are already showing signs they need you.**
> NeuraLeads finds the businesses that need what you sell, reaches the person who decides, and sends only the emails worth sending. Staffing firms, agencies, software and AI shops, healthcare billing — pick your business and see your first leads today.

**B — outcome + speed**
> **More conversations with buyers who are ready. Less time finding them.**
> Tell NeuraLeads what you sell. It finds companies showing the signal — hiring, expanding, launching — reaches the decision-maker, and keeps your mailboxes clean while it does.

**C — direct**
> **Leads for whatever you sell. Found, checked and contacted for you.**
> From recruiting to RCM to software to marketing: NeuraLeads watches for the moment a business needs you and reaches the right person first.

Loss section, draft:
> **Every week without it, someone else gets there first.** Buying signals don't wait: a job posting closes, a funding round gets spent, a new clinic picks a billing partner. While your team researches by hand, the business you'd have won is already talking to whoever reached them first.

## 6. Acceptance criteria

1. A visitor from any of the 6 business types sees their business named, the real sources for it, and a CTA that pre-selects it at signup.
2. Signing up with type X creates a tenant whose line of business is X with X's defaults; the first pipeline run uses X's sources (verified on a DB copy for all 6).
3. No claim on the page that §2 doesn't support. Every source named is live on prod.
4. Calculator: maths unit-tested; labelled as the visitor's numbers; works with keyboard and screen reader; static under reduced motion.
5. Mobile LCP on prod ≤ 2.0 s; A11y / BP / SEO 100; 0 px overflow at 360–1440.
6. Backend + frontend suites green; no new npm or pip dependency.

## 7. Estimate (PERT, human-equivalent)

| Slice | O / M / P (h) | PERT |
|---|---|---|
| A backend signup (+A4) | 3 / 5 / 8 | 5.2 |
| B signup picker | 2 / 3 / 5 | 3.2 |
| C custom sources | 2 / 3 / 6 | 3.3 |
| D copy + sections | 4 / 6 / 9 | 6.2 |
| E calculator | 4 / 6 / 10 | 6.3 |
| F verify + docs | 3 / 4 / 6 | 4.2 |
| **Total** | | **≈ 28 h (3.5 PD)** + 15 % contingency |

## 8. Owner decisions (2026-12-06)

1. **R1 → any B2B business.** Copy says "any business that sells to other businesses". Custom gets news + hiring signals + job boards, keyed on "Who do you sell to?". Slice C is in scope.
2. **R3 → self-change early.** The tenant admin can switch business type within 7 days of signup or before the first pipeline run, whichever comes first. A4 is in scope.
3. **Hero → option A (gain-first).** Verify "see your first leads today" before shipping: a Free tenant must be able to start a run on signup day. If it can't, reword.
4. **R2 → free sources for now.** Name only live sources. Paid keys are out of scope.
