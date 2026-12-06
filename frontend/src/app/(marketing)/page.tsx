import type { Metadata } from 'next'
import Link from 'next/link'
import Hero from '@/components/marketing/Hero'
import FeatureGrid from '@/components/marketing/FeatureGrid'
import FeatureShowcase from '@/components/marketing/FeatureShowcase'
import InlineCTA from '@/components/marketing/InlineCTA'
import LandingFAQ from '@/components/marketing/LandingFAQ'
import StickyMobileCTA from '@/components/marketing/StickyMobileCTA'
import SeeItRun from '@/components/marketing/SeeItRun'
import { OG_IMAGE } from '@/lib/og-image'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  title: 'NeuraLeads — Outbound that knows what not to send',
  description:
    'Ten job boards in, thirty emails out. Three-layer dedup, a company-size gate, seven validation providers and a ten-check send gate before anything reaches a mailbox.',
  openGraph: {
    images: [OG_IMAGE],
    title: 'NeuraLeads — Outbound that knows what not to send',
    description:
      'Full-pipeline outreach automation with a ten-check send gate on every path. Self-hosted or managed, no per-seat pricing.',
  },
}

/* ────────────────────────────────────────────────────────────────────────────
   Integrations — grouped by the job they do.
   Every name below is a real adapter in `services/adapters/`. The previous
   scrolling marquee listed Zapier, which the product does not integrate with.
   ──────────────────────────────────────────────────────────────────────────── */

const INTEGRATION_GROUPS: { role: string; names: string[] }[] = [
  {
    role: 'Job sources',
    names: ['Apollo', 'JSearch', 'TheirStack', 'SerpAPI', 'Adzuna', 'SearchAPI', 'USAJobs', 'Jooble', 'JobDataFeeds', 'Coresignal'],
  },
  {
    role: 'Contact discovery',
    names: ['Apollo', 'Seamless', 'Hunter.io', 'Snov.io', 'RocketReach', 'People Data Labs', 'Proxycurl'],
  },
  {
    role: 'Email validation',
    names: ['NeverBounce', 'ZeroBounce', 'Hunter', 'Clearout', 'Emailable', 'MailboxValidator', 'Reacher'],
  },
  {
    role: 'CRM and comms',
    names: ['HubSpot', 'Salesforce', 'Slack', 'Microsoft Teams', 'Twilio', 'Stripe'],
  },
  {
    role: 'Language models',
    names: ['Groq', 'OpenAI', 'Anthropic', 'Gemini'],
  },
]

function Integrations() {
  return (
    <section className="border-t border-paper-200 bg-paper px-6 py-14 md:py-20 lg:py-24">
      {/* Desktop: argument left, chip groups right (the right half used to sit empty).
          Text chips only — no third-party logos (trademarks). */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div className="max-w-[54ch] lg:sticky lg:top-28 lg:self-start">
          <h2 className="text-balance text-[clamp(1.9rem,3.6vw,2.9rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
            Bring your own providers.
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-ink-700">
            Every provider is an adapter behind a common interface, selected per tenant. Swap
            one out and nothing downstream changes — and you pay them directly, at their
            rates, not ours.
          </p>
        </div>

        <dl className="min-w-0">
          {INTEGRATION_GROUPS.map((g) => (
            <div
              key={g.role}
              className="grid grid-cols-1 gap-x-8 gap-y-1.5 border-t border-paper-200 py-4 first:border-t-0 first:pt-0 md:grid-cols-[10.5rem_1fr] md:gap-y-3 md:py-5"
            >
              <dt className="text-[14px] font-bold tracking-tight text-ink">{g.role}</dt>
              <dd className="text-[14px] leading-relaxed text-ink-700 md:hidden">{g.names.join(', ')}</dd>
              <dd className="hidden flex-wrap gap-x-2.5 gap-y-2 md:flex">
                {g.names.map((n) => (
                  <span
                    key={n}
                    className="rounded border border-paper-200 bg-paper-0 px-2.5 py-1 text-[13px] font-medium text-ink-700"
                  >
                    {n}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

/* ────────────────────────────────────────────────────────────────────────────
   Why teams switch — three honest structural claims, each verifiable.
   ──────────────────────────────────────────────────────────────────────────── */

const REASONS = [
  {
    head: 'One system, not five subscriptions',
    body: 'Sourcing, enrichment, validation, sending, inbox and deals are one pipeline sharing one database. Most teams arrive here consolidating three to five separate tools.',
  },
  {
    head: 'Priced per workspace, not per seat',
    body: 'One flat monthly price, with usage metered in credits. Provider costs are passed through at cost and tracked per source, down to fractions of a cent.',
  },
  {
    head: 'Self-host it if you want to',
    body: 'Run it on your own box with your own database and mailboxes. Your lead data and your reply history never have to leave your infrastructure.',
  },
]

function WhySwitch() {
  return (
    <section className="border-t border-paper-200 bg-paper-100 px-6 py-14 md:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <h2 className="max-w-[20ch] text-balance text-[clamp(1.9rem,3.6vw,2.9rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
          Why teams move over.
        </h2>

        <div className="mt-8 grid gap-x-14 gap-y-7 md:mt-12 md:grid-cols-3 md:gap-y-10">
          {REASONS.map((r) => (
            <div key={r.head} className="border-t-2 border-ink pt-5">
              <h3 className="text-[17px] font-bold leading-snug tracking-tight text-ink">
                {r.head}
              </h3>
              <p className="mt-3 text-[14.5px] leading-relaxed text-ink-700">{r.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-5">
          <Link
            href="/signup"
            data-cta="why"
            className="rounded-lg bg-brand-600 px-5 py-3 text-[15px] font-semibold text-white transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
          >
            Start free
          </Link>
          <Link
            href="/compare"
            className="inline-flex items-center gap-2 border-b-2 border-brand pb-0.5 text-[15px] font-semibold text-brand transition-colors hover:border-brand-700 hover:text-brand-700"
          >
            Full comparison against the major platforms
            <span aria-hidden>&rarr;</span>
          </Link>
        </div>
      </div>
    </section>
  )
}

/* ────────────────────────────────────────────────────────────────────────────
   Closing — bookends the hero drench.
   ──────────────────────────────────────────────────────────────────────────── */

function Close() {
  return (
    <section id="close-cta" className="bg-brand-600 px-6 py-14 md:py-20 lg:py-28">
      <div className="mx-auto flex max-w-7xl flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="max-w-[18ch] text-balance text-[clamp(2rem,4.2vw,3.25rem)] font-extrabold leading-[1.04] tracking-[-0.035em] text-white">
            Point it at your ICP tonight.
          </h2>
          <p className="mt-5 max-w-[48ch] text-[17px] leading-relaxed text-white/80">
            Connect a mailbox, set your industries and headcount ceiling, and read the run
            report in the morning before anything sends.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Link
            href="/signup"
            data-cta="close"
            className="rounded-lg bg-white px-6 py-3.5 text-[15px] font-semibold text-brand-700 transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Start free
          </Link>
          <Link
            href="/pricing"
            data-cta="close-pricing"
            className="rounded-lg border border-white/25 px-6 py-3.5 text-[15px] font-semibold text-white transition-colors duration-200 hover:border-white/50 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            See pricing
          </Link>
        </div>
      </div>
    </section>
  )
}

export default function LandingPage() {
  return (
    <>
      <Hero />
      <div id="pipeline">
        <FeatureGrid />
      </div>
      <InlineCTA
        position="after-specs"
        lead="Every figure above is real configuration, not a slide. Run it on your own ICP and read the report before anything sends."
      />
      {/* The gate section carries its own CTA (L11). */}
      <FeatureShowcase />
      <SeeItRun />
      <InlineCTA
        position="after-demo"
        lead="That's a demo workspace. Point the same run at your own industries and read your first report tomorrow morning."
      />
      <Integrations />
      <WhySwitch />
      <LandingFAQ />
      <Close />
      <StickyMobileCTA />
    </>
  )
}
