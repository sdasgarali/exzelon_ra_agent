import Link from 'next/link'
import PipelineDiagram from './PipelineDiagram'
import { PLAN_PRICES } from '@/lib/plan-catalog'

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
          {/* Each sentence is its own balanced block: one line for the first and at
              most two for the second at 1280-1440 (was 5 ragged lines at 13ch). */}
          <h1 className="max-w-[21ch] text-[clamp(2.125rem,3.6vw,3.25rem)] font-extrabold leading-[1.06] tracking-[-0.032em] text-white">
            <span className="block text-balance">Finding leads is easy.</span>
            <span className="block text-balance">
              Knowing what <em className="pr-[0.08em]">not</em> to send is the product.
            </span>
          </h1>

          <p className="mt-6 max-w-[50ch] text-[16.5px] leading-relaxed text-white/80">
            For staffing and recruiting firms. NeuraLeads finds employers while the role is
            still open, reaches the people who make the hiring call, then spends the rest of
            its run deciding what never leaves your mailbox — ten ordered checks at the door.
          </p>

          {/* Phones: the funnel panel sits below the fold, so state its punchline here.
              Same numbers and the same "illustrative" caveat as the panel's footnote. */}
          <p className="mt-6 text-[15px] font-semibold tabular-nums text-white lg:hidden">
            4,000 postings <span aria-hidden>→</span>
            <span className="sr-only">in,</span> 30 sends per mailbox a night
            <span className="block text-[12.5px] font-normal text-white/75">
              Illustrative run — volumes vary by ICP.
            </span>
          </p>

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
              href="#pipeline"
              data-cta="hero-secondary"
              className="rounded-lg border border-white/25 px-6 py-3.5 text-[15px] font-semibold text-white transition-colors duration-200 hover:border-white/50 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              How the gate works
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
