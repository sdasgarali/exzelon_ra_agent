import Link from 'next/link'
import { BUSINESS_TYPES, SOURCE_LABELS } from '@/lib/business-types'

/**
 * "Built for what you sell" (CR-003). One card per business type the product
 * really supports: the buying signal it watches for, the live sources behind it,
 * who it reaches, and a CTA that opens signup with that type already picked.
 *
 * Server component, no client JS. Every source named comes from
 * lib/business-types.ts, which only lists sources that have produced leads on prod.
 */
export default function BuiltForYou() {
  return (
    <section id="for-you" className="border-t border-paper-200 bg-paper px-6 py-14 md:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-[60ch]">
          <h2 className="text-balance text-[clamp(1.9rem,3.6vw,2.9rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
            Built for what you sell.
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-ink-700">
            Every business has a moment when a customer needs it. Pick yours: NeuraLeads sets up
            the sources that catch that moment and the people to reach when it happens.
          </p>
        </div>

        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 md:mt-12 lg:grid-cols-3 lg:gap-5">
          {BUSINESS_TYPES.map((bt) => (
            <li
              key={bt.key}
              className="flex min-w-0 flex-col rounded-xl border border-paper-200 bg-paper-0 p-5 md:p-6"
            >
              <h3 className="text-[18px] font-bold leading-snug tracking-tight text-ink">{bt.label}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-700">
                <span className="font-semibold text-ink">The moment: </span>
                {bt.signal}
              </p>

              <dl className="mt-4 space-y-3 text-[14px] leading-snug">
                <div>
                  <dt className="text-[12px] font-bold uppercase tracking-[0.06em] text-ink-500">Where leads come from</dt>
                  <dd className="mt-1">
                    <ul className="space-y-1 text-ink-700">
                      {bt.sources.map((s) => (
                        <li key={s} className="flex gap-2">
                          <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                          {SOURCE_LABELS[s]}
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold uppercase tracking-[0.06em] text-ink-500">Who it reaches</dt>
                  <dd className="mt-1 text-ink-700">{bt.reaches}</dd>
                </div>
              </dl>

              <Link
                href={`/signup?type=${bt.key}`}
                data-cta={`for-${bt.key}`}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 self-start border-b-2 border-brand pb-0.5 text-[15px] font-semibold text-brand transition-colors hover:border-brand-700 hover:text-brand-700 md:mt-auto md:pt-5"
              >
                Start free as a {bt.asA}
                <span aria-hidden>&rarr;</span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-6 max-w-[70ch] text-[13px] leading-relaxed text-ink-500">
          Any business that sells to other businesses fits. Pick &ldquo;Something else&rdquo; at
          signup, tell us who you sell to, and we watch the news for those companies expanding,
          opening, raising funding or changing leadership.
        </p>
      </div>
    </section>
  )
}
