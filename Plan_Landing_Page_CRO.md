# Plan — Landing page (neuraleads.ai/) visuals + conversion (2026-12-05)

Status: **APPROVED 2026-12-05** by Asgar — D1 product proof only · D2 first-party events · D3 funnel animation + screenshots (full scope) · D4 keep H1, add audience to subhead.
Branch: `feature/landing-cro` (worktree `../NeuraLeads__feature_landing-cro`). Effort: CR-002 in `docs/estimation/NeuraLeads_Effort_Estimate.xlsx`. **Merged with** the parallel audit on `feature/landing-v2` (`docs/landing/Landing_Audit_and_Proposal_2026-12-05.md`, owner chose this session to build, 2026-12-05): its CTA scorecard, FAQ list and Direction A are adopted below.
Audience (owner, 2026-12-05): **staffing & recruiting firms doing BD**. Code: `frontend/src/app/(marketing)/page.tsx`, `frontend/src/components/marketing/*`.

## 1. Baseline (measured 2026-12-05 on production, read-only)

| Metric | Mobile | Desktop | Source |
|---|---|---|---|
| Lighthouse Performance | 100 | 100 | Lighthouse 13.7 |
| Lighthouse Accessibility | 96 | 96 | 31 colour-contrast failures: 10 send-gate reason codes `#da3510` @11px (4.22:1) **and 21 footer links/captions** slate-500/600 on #0a0e27 (3.99:1 / 2.51:1). *Corrected 2026-12-05 — the first read listed only the first 10 items.* |
| Lighthouse Best Practices / SEO | 100 / 100 | 100 / 100 | |
| LCP / CLS / TBT | 1.5 s / 0 / 0 ms | 0.4 s / 0 / 0 ms | |
| Page height | 8,443 px | 5,385 px | Playwright |
| Primary CTAs (signup) | 2 (y=475, y=7,453) | 3 incl. nav (y=12, 661, 4,779) | gap ≈ 7,000 px mobile / 4,100 px desktop with no CTA |
| Visual media | 2 img, 1 svg, 0 video/canvas, 0 product screenshots | same | |
| Social proof | none | none | |
| Web analytics / CTA tracking | **none** (cannot measure conversion today) | | |
| CTA copy accuracy | "Start free trial" — **no trial exists**; signup lands on the **Free** plan | | `backend/app/core/plans.py` |
| Structured data (JSON-LD) | stale: 3 offers $49–$199; real = Free $0 / Pro $99 / Max $299 (+Custom) | | `(marketing)/layout.tsx` |

**Keep (deliberate, working):** flat brand-indigo drench, asymmetric argument/evidence hero, honest
"every figure is real config" rule, spec-sheet feature list, real send-gate list, perf 100.

## 2. Targets (measurable, verified before merge)

| # | Target | How measured |
|---|---|---|
| T0 | **CTA score ≥ 85/100** (from 51) on the landing-v2 13-criterion scorecard — expected after: #3 consistent label 10, #4 value copy 9, #7 cadence+sticky 10, #9 continuity 4, #10 value prop 8, #12 risk reversal 5, #13 tracked 5; #8 friction unchanged 5; #11 social proof stays 0–3 (product proof only, by decision D1) | re-score with the same evidence method (Playwright + code) |
| T1 | Lighthouse Perf ≥ 95, A11y **100**, BP 100, SEO 100 — mobile + desktop | Lighthouse on prod-build locally, then prod |
| T2 | LCP ≤ 2.0 s mobile, CLS ≤ 0.02, TBT ≤ 100 ms (motion must not regress) | Lighthouse |
| T3 | A signup CTA visible within every ~1.5 viewports of scroll (max CTA gap ≤ 1,500 px desktop / 1,800 px mobile) | Playwright CTA-position script (`shoot.js`) |
| T4 | One consistent, truthful primary CTA label everywhere (hero, nav, sticky, close) | grep + Playwright |
| T5 | Real product imagery: ≥ 3 genuine app screenshots (owned → zero copyright) | DOM count |
| T6 | Purposeful motion: hero funnel animation + scroll reveals, all `transform/opacity`, `prefers-reduced-motion` static fallback | code review + reduced-motion screenshot |
| T7 | Conversion instrumentation live: page views, CTA clicks by position, signup starts/completes → **baseline CTR & visit→signup rate after 2 weeks**, then A/B tests | analytics dashboard |
| T8 | Responsive at 360 / 768 / 1024 / 1440 — no horizontal scroll | Playwright screenshots |

## 3. Proposed changes

### Quick wins
- [x] 1. CTA copy truthful + stronger: "Start free trial" → **"Start free — no card"** (hero, close; nav "Get Started" → "Start free"). Microcopy under hero CTA: "Free plan · Pro $99/mo · no per-seat pricing".
- [x] 2. Fix contrast: reason-code colour darkened to ≥ 4.5:1 on `#f3f3f8` (A11y 96 → 100).
- [x] 3. Fix JSON-LD offers to the real plan matrix (read from one constant, not hard-coded twice).
- [x] 4. Hero subhead: add **who it's for + outcome** in plain words (current copy explains mechanism, not the buyer's win). Copy options in §5.

### High-impact
- [x] 5. **Animated hero funnel** (tier-1 procedural, zero copyright): records flow as dots into the existing to-scale bars and visibly drop out at each gate (dedup, company gate, validation, send gate), ending at "30 / mailbox / day". SVG + CSS transforms, ~8 KB, starts after LCP, static under reduced-motion. Reinforces the core message ("what not to send") instead of decorating.
- [x] 6. **"See it run" product section**: 3 real screenshots of the live app (pipeline run report, send-gate decisions on a lead, unified inbox), captured from a demo tenant with **synthetic data only** (no real contacts/PII), in a light device frame, lazy-loaded WebP/AVIF, scroll-reveal.
- [x] 7. **CTA cadence**: inline CTA after the spec sheet and after the send gate; **mobile sticky bottom CTA bar** that appears after the hero leaves the viewport and hides over the closing section.
- [x] 8. **Objection handling**: FAQ before the close — "Will this hurt my domain?", "Do I need my own provider keys?", "Self-hosted vs managed?", "What does the free plan include?", "How long until the first run?", "Can I approve every email before it sends?" — reuse `FAQAccordion`, with FAQPage JSON-LD. Answers only from verified product facts.
- [x] 8b. **Message continuity**: `/signup` states "Free plan · no credit card" so the CTA promise is restated on arrival (scorecard #9).
- [x] 9. **Proof, honestly sourced**: only real, permissioned proof (see decision D1). No invented logos, testimonials, counts or ROI numbers. (`ROICalculator.tsx` — untracked — uses an assumed $79/seat competitor cost; **not** used unless figures are sourced.)
- [x] 10. **Instrumentation** for T7 (decision D2) with events: `cta_click{position,label}`, `signup_start`, `signup_complete`, scroll depth 25/50/75/100.

### Test ideas (after 2 weeks of baseline data)
- A/B hero headline: current vs outcome-led (§5).
- A/B CTA label: "Start free — no card" vs "Run my first pipeline free".
- Sticky mobile CTA on vs off.

## 4. Asset & motion compliance
Procedural/owned only (SVG/CSS + framer-motion, already a dependency) and our own product screenshots → no third-party media, so `ASSET_LICENSES.md` gets a row only if any third-party asset is later added. No new npm dependencies. Animate `transform`/`opacity` only; never delay LCP; reduced-motion fallback; no autoplay audio.

## 5. Copy alternatives (hero)
- **Current:** "Finding leads is easy. Knowing what *not* to send is the product." — memorable, but says mechanism, not who/outcome.
- **A (outcome + audience):** "Reach companies the week they start hiring — without burning your domain." Sub: "NeuraLeads finds employers posting roles in your industries, finds the decision-makers, and only sends what passes ten deliverability checks."
- **B (keep the hook, add the who):** keep current H1; sub starts: "For staffing and B2B service teams: NeuraLeads turns fresh job postings into verified decision-makers…"
- **C (numbers):** "4,000 job postings in. 30 safe, verified emails out. Every night."

## 6. Decisions (resolved 2026-12-05 — see Status line)
- **D1 Proof:** can any real client (e.g. Exzelon) be named or quoted, with permission? If not → product-proof only (screenshots + real config numbers).
- **D2 Analytics:** which tool for T7? (options in chat)
- **D3 Hero direction:** animated funnel + "See it run" screenshots (recommended), or a subset.
- **D4 Headline:** keep current (B) vs test A/C.

## 7. Delivery slices (each: branch commit + Playwright screenshots + Lighthouse)
1. Quick wins 1–4 → 2. Hero funnel animation → 3. Product screenshots section → 4. CTA cadence + sticky mobile CTA + FAQ → 5. Instrumentation → PR → deploy (with approval) → re-measure prod vs §1.

## 8. Results (2026-12-05, branch `feature/landing-cro`, production build served locally)

| # | Target | Before (prod) | After | Met? |
|---|---|---|---|---|
| T0 | CTA score ≥ 85 | 51/100 | **83/100** (±3: #4, #10, #11 are judgement) — #3 6→10, #4 6→9, #7 3→10, #9 1→4, #10 4→8, #11 0→2, #12 1→5, #13 0→5 | Close, not met |
| T1 | Lighthouse Perf/A11y/BP/SEO | 100/96/100/100 | **100/100/92*/100** mobile + desktop | A11y ✓ · BP see * |
| T2 | LCP / CLS / TBT (mobile) | 1.5 s / 0 / 0 | 1.6 s / 0 / 0 | ✓ |
| T3 | CTA reachable | 2 in-page CTAs, gap 4,100 px desktop / 7,000 px mobile | 6 in-page CTAs; fixed-nav CTA (≥768px) + sticky bar (<768px) = a CTA always on screen; largest in-page gap 2,242 px (demo section) | ✓ always-on-screen; in-page ≤1,500 px ✗ |
| T4 | One truthful CTA label | 3 labels incl. false "free trial" | "Start free" everywhere | ✓ |
| T5 | ≥ 3 real product screens | 0 | 3 (synthetic demo data) | ✓ |
| T6 | Purposeful motion, reduced-motion safe | fade-in only | record-flow funnel; 0 dots under reduced motion | ✓ |
| T7 | Conversion instrumentation | none | `marketing_events` + `/dashboard/site-analytics`; verified end to end | ✓ (baseline CTR after 2 weeks of prod data) |
| T8 | Responsive 360/768/1024/1440 | — | 0 px horizontal overflow at all widths | ✓ |

\* BP 92 locally is a test-setup artefact: the prod CSP is `connect-src 'self' https:` and locally the analytics POST goes to `http://localhost:8020` (another origin). On neuraleads.ai the API is same-origin. **Re-measure on prod after deploy.**

### Still open
- Deploy (needs owner go-ahead) → re-run Lighthouse on prod, confirm BP 100 and the first `/marketing/metrics` rows.
- Scorecard #8 friction (5 required signup fields, no SSO) and #11 social proof — separate decisions (Google sign-in = new dependency; customer quotes need permission).
- Set a 2-week baseline from `/dashboard/site-analytics`, then run the A/B tests in §3.

## 9. Polish pass (2026-12-05) — performance + look & feel

Brief: `PROMPT_Landing_Polish_Pass.md`. Baseline evidence: `docs/landing/polish-baseline-2026-12-05/`; after evidence: `docs/landing/polish-after-2026-12-05/` (Lighthouse JSON, `shoot.js` + `shoot-output.txt`, screenshots at 360/390/768/1024/1280/1440 and reduced motion). All numbers below were measured with Lighthouse 12.8.2. The before/after table is a production build served locally, same-origin like prod; the **prod re-measure** further down is neuraleads.ai after the deploy (2026-12-06).

### Before / after

| Metric | Before mobile | After mobile | Before desktop | After desktop |
|---|---|---|---|---|
| Perf / A11y / BP / SEO | 94 / 100 / 93 / 100 | **98–99** / 100 / **100** / 100 | 100 / 100 / 93 / 100 | 100 / 100 / **100** / 100 |
| LCP (simulated) | 3.1 s | **2.3 s** (median of 3: 2.4 / 2.3 / 2.3) | 0.7 s | **0.5 s** |
| LCP element | nav logo PNG | hero subhead text | nav logo PNG | H1 |
| CLS / TBT | 0 / 0 ms | 0 / 0 ms | 0 / 0 ms | 0 / 0 ms |
| Total bytes | 433 KiB | **339 KiB** | 561 KiB | **450 KiB** |
| Script transfer on load | 215.5 KiB (18 files) | **173.3 KiB** (17) | | |
| Unused JS | 36.1 KiB (framer-motion) | **0** | 36.1 KiB | **0** |
| Unused CSS / render-blocking | 21.0 KiB / 301 ms | 16.9 KiB / 303 ms | 20.7 KiB / 76 ms | 16.5 KiB / 75 ms |
| Responsive-image waste | 17.3 KiB | **0** | 68.1 KiB | **0** |
| Legacy JS | 11.1 KiB | 11.1 KiB | 11.1 KiB | 11.1 KiB |
| Fonts on `/` | Archivo + Inter preloaded | **Archivo only** (Inter never requested) | same | same |
| Page height | 11,977 px (390) | **8,899 px (390)** · 9,232 px (360) | 8,696 px | 8,032 px |
| Horizontal overflow 360/768/1024/1440 | — | 0 / 0 / 0 / 0 px | | |
| H1 lines per sentence | 5 lines total at 1440 | 1 + 2 at 390–1440 | | |

### Items

| Item | Status | Notes |
|---|---|---|
| P1 hero text static | ✓ | `.hero-rise` only on the funnel panel. |
| P2 Inter + providers off root | ✓ | `components/app-shell.tsx` in dashboard/login/signup/forgot/reset/verify layouts (no route-group move; URLs unchanged). Client dashboard layout → `dashboard/dashboard-shell.tsx`. |
| P3 framer-motion off marketing | ✓ | ScrollReveal = IO + CSS; FAQ = `<details>`; Navbar/pricing/compare = CSS. No framer chunk on any marketing route (`/pricing` 140 → 96 kB first load). Package still in `package.json` (unused) — remove separately. |
| P4 inline SVG logo | ✓ | Traced from the PNG; same ratio/dimensions. |
| P5 images | ✓ (changed approach) | `images.formats` set, **but** `output: 'standalone'` without `sharp` makes next/image serve originals (verified). Screens ship pre-sized AVIF/WebP via `<picture srcset>` (`make_product_variants.py`). Adding `sharp` = new dependency → owner decision. |
| P6 bundle/CSS | partial | App-only CSS (27 KB) split out; browserslist added. Legacy-JS 11 KiB unchanged (Next's own polyfills, not affected by browserslist). Tailwind utilities remain one global sheet (splitting needs two Tailwind builds — not practical now). |
| P7 local parity | ✓ with limit | Opt-in `API_PROXY_ORIGIN` rewrite: BP 100 locally. Limit: Next's proxy sends the API Host, so FastAPI slash-redirects (e.g. `/api/v1/lob`) escape to the API origin; app/e2e runs need an nginx-like proxy (used for e2e). |
| L8 headline wrap | ✓ | 1 + 2 lines at 1024–1440. |
| L9 funnel panel | ✓ | 7 px dots clear of labels; label rule inside ≥25% else outside-right; amber 30/mailbox/day payoff; static under reduced motion. |
| L10 navy gate band | ✓ | Reason codes 11:1, body 10.8:1; A11y 100. |
| L11 CTA strips | ✓ | Two strips kept; gate + why CTAs in-section. Nav (≥768) + sticky (<768) unchanged. |
| L12 See a run | ✓ | Key-region crops ~760 px, alternating, 3 callouts each, `<dialog>` zoom (Esc, backdrop, Tab trap, focus return — tested). |
| L13 mobile length | ✓ at 390 / ✗ at 360 | 8,899 px at 390; 9,232 px at 360 (232 over). Next step if 360 matters: collapse the gate check list to 5 + "show all" on phones. |
| L14 providers layout | ✓ | Side by side ≥1024; text chips only. |
| L15 mobile claim | ✓ | Above the fold at 390×844, marked illustrative. |
| L16 copy hygiene | ✓ | "70% less cost" removed (only in root metadata); "4 AI engines" → "4 language-model providers" where unnamed; footer tagline on voice. |

### Targets

| # | Target | Result | Met? |
|---|---|---|---|
| G1 | Mobile Perf ≥ 98, LCP ≤ 2.0 s, CLS ≤ 0.02, TBT ≤ 100 ms; desktop 100 | **Prod:** Perf 99–100, **LCP 1.8 s**, CLS 0, TBT 0; desktop 100. (Local build: LCP 2.3 s.) | ✓ on prod |
| G2 | A11y 100, SEO 100, BP 100 locally | 100 / 100 / 100 both | ✓ |
| G3 | No framer chunk, no Inter on `/` | none requested | ✓ |
| G4 | Mobile ≤ 9,000 px; 0 overflow | 8,899 (390) / 9,232 (360); 0 px | ✓ at 390, ✗ at 360 |
| G5 | Always-visible CTA; all "Start free" | 6–7 CTAs, one label; nav + sticky kept | ✓ |
| G6 | Reduced motion static, nothing hidden | 0 running animations, 0 hidden text | ✓ |

### Prod re-measure (2026-12-06, after deploy)

Deployed `fd22c71` (PR #160) to neuraleads.ai at 00:28 UTC; measured at 00:29 UTC. Lighthouse 12.8.2, default mobile (simulated slow 4G, 4× CPU) and desktop presets. Evidence: `lh-prod-mobile.json`, `lh-prod-desktop.json`.

| Metric | Polish baseline — local mobile | Prod after — mobile | Prod after — desktop |
|---|---|---|---|
| Perf / A11y / BP / SEO | 94 / 100 / 93 / 100 | **99–100 / 100 / 100 / 100** (3 runs) | **100 / 100 / 100 / 100** |
| LCP (simulated) | 3.1 s | **1.8 s** (1.84 / 1.84 / 1.82) | **0.4 s** |
| FCP · TBT · CLS | — | 1.1 s · 0 ms · 0 | 0.3 s · 0 ms · 0 |
| LCP element | nav logo PNG | hero subhead text | — |
| LCP phases | — | TTFB 615–638 ms + render delay 1,200 ms (load delay / load time 0) | — |
| Total bytes · script | 433 KiB | 336 KiB · 172 KiB script | 444 KiB |

**Comparability:** the polish baseline (column 1) was measured on a local build (`localhost:3100`), not on prod; no Lighthouse 12.8 run exists of prod before this deploy. The only earlier prod figure is §1's pre-overhaul page under Lighthouse 13.7 (mobile LCP 1.5 s). That is a different page and a different Lighthouse version, so it can't be read as "1.5 → 1.8 s". What this section establishes is that the deployed page meets G1 on prod.

**Why prod (1.8 s) beats the local build (2.3 s):** the LCP element is hero text, so LCP = TTFB + render delay (no image load). Measured from the two JSON files:

| Phase | Local after (`lh-mobile.json`) | Prod after (`lh-prod-mobile.json`) |
|---|---|---|
| Server response (real) | 7 ms | 51 ms |
| TTFB phase (simulated) | 454 ms | 615–638 ms |
| Render delay (simulated) | **1,958 ms** | **1,200 ms** |
| Scripts | 17 · 174 KiB transfer | 17 · 172 KiB transfer |
| Protocol | HTTP/1.1 (all 25 requests) | HTTP/2 (all 25 requests) |

So the gap is all render delay, not the server: prod's TTFB is slightly worse, and the JavaScript is the same. The one structural difference is the protocol. Lighthouse's simulator models HTTP/1.1 with a limited pool of parallel connections per origin, so 17 scripts queue, and HTTP/2 multiplexes them. That is the **likely** cause; it was inferred from the data, not isolated by experiment. Observed (unthrottled) LCP in the local trace was 75 ms. Lesson for future local measurements: put an HTTP/2 + TLS proxy in front, or treat local mobile LCP as pessimistic.

**Further LCP work (optional, target already met):** (1) make Navbar's auth-store read lazy; (2) Next 15 upgrade (smaller runtime) — separate decision.

### Verification run (2026-12-05)
- `npm run lint`: exits 0 but **lints nothing** (no ESLint config in the repo; `next lint` stops at its setup prompt). Substitute: ESLint with `eslint-config-next/core-web-vitals` (throwaway config) on all changed files → 0 problems.
- `tsc --noEmit` 0 errors · `npm test` 24 suites / 182 tests passed · `npm run build` ✓.
- Playwright e2e (PR #159 specs) against this build behind an nginx-like proxy, throwaway API on a copied test DB: **68 passed, 15 failed, 5 skipped, 17 did not run**. 3 failures were my test config (API calls cross-origin) and **passed on rerun** with a same-origin API. The other 12 are data/known: the test DB has 1 tenant (Pro), 0 campaigns, 0 deals, 13 mailboxes (specs expect ≥3 tenants, a Max tenant, campaigns, deals, 5 mailboxes); templates and mailbox-warmup are the same two failures as the 2026-12-05 prod run. 17 "did not run" are the rest of serial suites after those failures. Auth, dashboard, users, inbox, contacts, clients, leads all pass — no regression from P2.

## 10. Audience widened to any B2B business (2026-12-06, CR-003)

**Owner decision 2026-12-06** supersedes the audience in §1–§9 ("staffing & recruiting firms doing BD"). The page now speaks to any business that sells to other businesses; staffing is one of six first-class business types. Full plan, deviations and verification: `Plan_Landing_Any_Business.md`.

| Owner choice | Built |
|---|---|
| "Any business" + a self-serve type picker | Signup asks "What do you sell?" (6 types); the API creates that line of business with its sources; admins can switch in the first week (dashboard card) |
| Copy angle: both gain and cost of waiting | Hero option A: "Your next customers are already showing signs they need you." Close: "Every week without it, someone else gets there first." |
| Interactive growth calculator | `#growth`: visitor's own rates, real limits (warm-up, 30/day, plan caps), crosshair chart + table view, lazy-loaded |
| Claim scope | "Any business that sells to other businesses" (B2B), with sources named only where prod has produced leads |
| Paid sources | Not now: free sources only (Google Places / Crunchbase / BuiltWith unkeyed) |

Ground rules from §9 kept: "Start free" is the only primary CTA label (type cards read "Start free as a …"); transform/opacity motion only (the calculator has none); reduced motion is static; no invented proof (calculator output is labelled "Your numbers, not our claim").

**Metrics after (local parity, Lighthouse 12.8):** mobile Perf 99, A11y/BP/SEO 100, LCP 2.3 s (= polish pass locally; 1.8 s on prod then), CLS 0; desktop 100 across. **Mobile height grew to 11,579 px at 390** (was 8,899): the 9,000 px target from §9 is superseded pending an owner call. Re-measure on prod after deploy.
