/**
 * Objection handling before the close.
 *
 * Native <details>/<summary>: keyboard- and screen-reader-accessible with no JS and
 * no layout animation. Every answer restates a fact the product or another page of
 * this site already commits to — nothing here is a new claim:
 *  - send gate, 30/mailbox/day, 10-day cooldown, Valid-only: services/send_gate.py,
 *    core/config.py, and the send-gate section of this page
 *  - free tier numbers: pricing page FAQ (300 credits, 500 emails, ~50 contacts)
 *  - business types: lib/business-types.ts (sources live on prod), signup picker,
 *    PUT /lob/business-type (7-day / first-run window), CR-003
 *  - preview mode: services/pipelines/outreach.py (`preview_mode` creates drafts
 *    instead of sending); AI replies below the confidence threshold wait for review
 *    (services/ai_reply_agent_service.py)
 *
 * Also emits FAQPage structured data from the same array, so the two can't diverge.
 */

export const LANDING_FAQ: { q: string; a: string }[] = [
  {
    q: 'Does it work for my kind of business?',
    a: 'If you sell to other businesses, yes. Staffing and recruiting, healthcare billing and RCM, software development, AI services and marketing agencies each get lead sources set up for them; for anything else, pick "Something else" and tell us who you sell to, and we watch the news for those companies expanding, opening, raising funding or changing leadership. Every workspace also gets companies that are hiring right now. You can switch business type yourself in your first week.',
  },
  {
    q: 'Will this hurt my domain?',
    a: 'It is built not to. Every message passes ten ordered checks before it can leave, the first failure stops it, and there is no "send anyway". Each mailbox is paced at 30 emails a day, nobody hears from you twice within 10 days, and only addresses verified as Valid can ever be emailed. A built-in warmup engine checks SPF, DKIM and DMARC and builds mailbox reputation first.',
  },
  {
    q: 'Do I need my own data-provider accounts?',
    a: 'Not to get started. On the managed plans, sourcing, enrichment, validation and AI work are paid from your monthly credits. If you self-host, you connect your own provider accounts and pay them directly, at their rates.',
  },
  {
    q: 'Self-hosted or managed — what is the difference?',
    a: 'Managed runs on our infrastructure and you sign in. Self-hosted runs on your own server with your own database and mailboxes, so your lead data and reply history never have to leave your infrastructure. The product and the send gate are the same either way.',
  },
  {
    q: 'What does the free plan include?',
    a: 'It is a free tier, not a trial: it never expires and needs no card. You get 300 credits and 500 emails a month — enough to source, enrich, validate and email around 50 contacts — and you can upgrade to Pro or Max whenever you outgrow it.',
  },
  {
    q: 'How long until the first run?',
    a: 'The same day. Verify your email and start your first run straight away; for every business type except staffing, a first scan for buying signals also starts on its own. Connect a mailbox when you are ready to send — nothing goes out before you say so.',
  },
  {
    q: 'Can I approve every email before it sends?',
    a: 'Yes, if you want to. Run outreach in preview mode and every message lands in Email Preview & Approve as a draft you can edit, approve or reject; nothing goes out until you approve it. AI-drafted replies below your confidence threshold always wait for your review.',
  },
]

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: LANDING_FAQ.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
}

export default function LandingFAQ() {
  return (
    <section id="faq" className="border-t border-paper-200 bg-paper px-6 py-14 md:py-20 lg:py-24">
      <script
        type="application/ld+json"
        // Static data, but escape '<' so text can never close the script tag early.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 md:gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div>
          <h2 className="max-w-[16ch] text-balance text-[clamp(1.9rem,3.6vw,2.9rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
            Questions buyers ask first.
          </h2>
          <p className="mt-5 max-w-[40ch] text-[16px] leading-relaxed text-ink-700">
            Straight answers on deliverability, cost and control. Anything else?{' '}
            <a href="/contact" className="font-semibold text-brand underline-offset-4 hover:underline">
              Ask us
            </a>
            .
          </p>
        </div>

        <div className="border-t border-paper-200">
          {LANDING_FAQ.map(({ q, a }) => (
            <details key={q} className="group border-b border-paper-200">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-6 py-5 text-[16px] font-bold tracking-tight text-ink marker:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 [&::-webkit-details-marker]:hidden">
                {q}
                <span
                  aria-hidden
                  className="shrink-0 text-[20px] font-medium leading-none text-brand transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
                >
                  +
                </span>
              </summary>
              <p className="max-w-[62ch] pb-6 text-[15px] leading-relaxed text-ink-700">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
