# Plan — Landing page (neuraleads.ai/) visuals + conversion (2026-12-05)

Status: **APPROVED 2026-12-05** by Asgar — D1 product proof only · D2 first-party events · D3 funnel animation + screenshots (full scope) · D4 keep H1, add audience to subhead.
Branch: `feature/landing-cro` (worktree `../NeuraLeads__feature_landing-cro`). Effort: CR-002 in `docs/estimation/NeuraLeads_Effort_Estimate.xlsx`. **Merged with** the parallel audit on `feature/landing-v2` (`docs/landing/Landing_Audit_and_Proposal_2026-12-05.md`, owner chose this session to build, 2026-12-05): its CTA scorecard, FAQ list and Direction A are adopted below.
Audience (owner, 2026-12-05): **staffing & recruiting firms doing BD**. Code: `frontend/src/app/(marketing)/page.tsx`, `frontend/src/components/marketing/*`.

## 1. Baseline (measured 2026-12-05 on production, read-only)

| Metric | Mobile | Desktop | Source |
|---|---|---|---|
| Lighthouse Performance | 100 | 100 | Lighthouse 13.7 |
| Lighthouse Accessibility | 96 | 96 | only failure: send-gate reason codes `#da3510` @11px = 4.22:1 (< 4.5:1), ×10 |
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
- [ ] 1. CTA copy truthful + stronger: "Start free trial" → **"Start free — no card"** (hero, close; nav "Get Started" → "Start free"). Microcopy under hero CTA: "Free plan · Pro $99/mo · no per-seat pricing".
- [ ] 2. Fix contrast: reason-code colour darkened to ≥ 4.5:1 on `#f3f3f8` (A11y 96 → 100).
- [ ] 3. Fix JSON-LD offers to the real plan matrix (read from one constant, not hard-coded twice).
- [ ] 4. Hero subhead: add **who it's for + outcome** in plain words (current copy explains mechanism, not the buyer's win). Copy options in §5.

### High-impact
- [ ] 5. **Animated hero funnel** (tier-1 procedural, zero copyright): records flow as dots into the existing to-scale bars and visibly drop out at each gate (dedup, company gate, validation, send gate), ending at "30 / mailbox / day". SVG + CSS transforms, ~8 KB, starts after LCP, static under reduced-motion. Reinforces the core message ("what not to send") instead of decorating.
- [ ] 6. **"See it run" product section**: 3 real screenshots of the live app (pipeline run report, send-gate decisions on a lead, unified inbox), captured from a demo tenant with **synthetic data only** (no real contacts/PII), in a light device frame, lazy-loaded WebP/AVIF, scroll-reveal.
- [ ] 7. **CTA cadence**: inline CTA after the spec sheet and after the send gate; **mobile sticky bottom CTA bar** that appears after the hero leaves the viewport and hides over the closing section.
- [ ] 8. **Objection handling**: FAQ before the close — "Will this hurt my domain?", "Do I need my own provider keys?", "Self-hosted vs managed?", "What does the free plan include?", "How long until the first run?", "Can I approve every email before it sends?" — reuse `FAQAccordion`, with FAQPage JSON-LD. Answers only from verified product facts.
- [ ] 8b. **Message continuity**: `/signup` states "Free plan · no credit card" so the CTA promise is restated on arrival (scorecard #9).
- [ ] 9. **Proof, honestly sourced**: only real, permissioned proof (see decision D1). No invented logos, testimonials, counts or ROI numbers. (`ROICalculator.tsx` — untracked — uses an assumed $79/seat competitor cost; **not** used unless figures are sourced.)
- [ ] 10. **Instrumentation** for T7 (decision D2) with events: `cta_click{position,label}`, `signup_start`, `signup_complete`, scroll depth 25/50/75/100.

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
