import Link from 'next/link'
import PipelineDiagram from './PipelineDiagram'
import { PLAN_PRICES } from '@/lib/plan-catalog'
import { BUSINESS_TYPES } from '@/lib/business-types'

/**
 * Hero — drenched in the brand indigo (#4B4CE3), flat, no gradient.
 *
 * The composition is asymmetric on purpose: argument on the left, evidence on
 * the right. The evidence is the actual pipeline drawn to scale, which is the
 * one thing on this page a competitor can't copy without building the gate.
 *
 * The transparent navbar sits on this drench, which is why the hero owns the
 * top padding rather than the layout.
 */
export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-brand-600">
      {/* Fine grid — a drafting surface, not a glow. Masked so it fades out. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
          backgroundSize: '88px 88px',
          maskImage: 'radial-gradient(ellipse 80% 80% at 20% 30%, #000 20%, transparent 78%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 80% at 20% 30%, #000 20%, transparent 78%)',
        }}
      />

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 gap-10 px-6 pb-12 pt-20 md:pb-16 md:pt-24 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-14 lg:pb-20 lg:pt-28">
        {/* ── Argument ──
            Rendered static on purpose: the H1/subhead is the LCP element, and an
            opacity-0 start delayed it by ~2 s on mobile. Only the evidence panel rises in. */}
        <div>
          {/* max-width lives on the text elements, not the wrapper: a `ch` bound on
              the wrapper resolves against its own 16px font, not the headline's. */}
          {/* Gain-first headline for any B2B seller (CR-003, owner-approved option A). */}
          <h1 className="max-w-[20ch] text-balance text-[clamp(2.125rem,3.6vw,3.25rem)] max-[379px]:text-[1.875rem] font-extrabold leading-[1.06] tracking-[-0.032em] text-white">
            Your next customers are already showing signs they need you.
          </h1>

          <p className="mt-6 max-w-[52ch] text-[16.5px] leading-relaxed text-white/80">
            NeuraLeads finds the businesses that need what you sell, reaches the person who
            decides, and sends only the emails worth sending. Staffing firms, agencies, software
            and AI shops, healthcare billing — pick your business and see your first leads today.
          </p>

          {/* Each chip opens signup with that business type already picked. */}
          <nav aria-label="Start free as" className="mt-6">
            <ul className="flex flex-wrap gap-2">
              {BUSINESS_TYPES.map((bt) => (
                <li key={bt.key}>
                  <Link
                    href={`/signup?type=${bt.key}`}
                    data-cta={`hero-type-${bt.key}`}
                    className="inline-flex min-h-[40px] items-center rounded-full border border-white/30 px-3.5 text-[13.5px] font-medium text-white transition-colors duration-200 hover:border-white/60 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {bt.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-6 flex flex-wrap items-center gap-3 lg:mt-10">
            <Link
              href="/signup"
              id="hero-cta"
              data-cta="hero"
              className="rounded-lg bg-white px-6 py-3.5 text-[15px] font-semibold text-brand-700 shadow-[0_1px_0_rgba(0,0,0,0.06)] transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Start free
            </Link>
            <Link
              href="#growth"
              data-cta="hero-secondary"
              className="rounded-lg border border-white/25 px-6 py-3.5 text-[15px] font-semibold text-white transition-colors duration-200 hover:border-white/50 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              Project your growth
            </Link>
          </div>

          <p className="mt-6 text-[13px] text-white/75">
            Free plan, no credit card. Pro is ${PLAN_PRICES.pro.monthly}/mo for the whole team —
            no per-seat fees.
          </p>
        </div>

        {/* ── Evidence ── */}
        <div
          className="hero-rise lg:pt-2"
        >
          <div className="mb-5 flex items-baseline justify-between border-b border-white/15 pb-3">
            <h2 className="text-[14px] font-semibold tracking-tight text-white">
              A typical overnight run
            </h2>
            <span className="text-[12px] tabular-nums text-white/70">4,000 → 30</span>
          </div>
          <PipelineDiagram tone="brand" />
        </div>
      </div>
    </section>
  )
}
