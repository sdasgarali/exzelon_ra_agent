import Image from 'next/image'

/**
 * Product proof — the real app, not a mockup.
 *
 * Three screenshots of the live UI taken from a demo workspace filled with
 * synthetic data (fictional employers on reserved .example domains, non-IT roles
 * in target industries; see Plan_Landing_Page_CRO.md slice 3). Owned assets, so no
 * third-party licence applies. They follow one overnight run in order: what was
 * sourced, what was filtered out before any credit was spent, and the replies.
 *
 * next/image with explicit dimensions → no layout shift; lazy below the fold.
 */
const STEPS = [
  {
    n: '01',
    title: 'Fresh postings, already qualified',
    body: 'Every morning starts with employers that are hiring right now — in your industries, under your headcount ceiling, with the salary band and source on every row.',
    src: '/images/product/leads-sourced.webp',
    width: 1600,
    height: 1115,
    alt: 'NeuraLeads Leads screen: ten job postings from fictional employers such as Ridgeview Logistics and Harbor Point Health, with salary range, state, posting date and source, and status counts for new, enriched, validated and sent.',
  },
  {
    n: '02',
    title: 'A run report before anything sends',
    body: 'See exactly what the run kept and what it threw away — duplicates and out-of-ICP employers are removed before a single credit is spent on enrichment.',
    src: '/images/product/run-report.webp',
    width: 1600,
    height: 1365,
    alt: 'Pipeline Run Report: 142 new leads added from 259 discovered, 61 duplicates filtered, and a per-source breakdown for JSearch and TheirStack with retrieved, new, duplicate and excluded counts.',
  },
  {
    n: '03',
    title: 'Replies sorted for you',
    body: 'Answers land in one inbox across every mailbox, already labelled — interested, question, out of office, not interested — with the contact and company beside the thread.',
    src: '/images/product/inbox-replies.webp',
    width: 1600,
    height: 1122,
    alt: 'Unified inbox with four reply threads labelled Interested, Question, Out of Office and Not Interested, an open conversation with a fictional Chief Nursing Officer, and the contact details panel.',
  },
]

export default function SeeItRun() {
  return (
    <section id="see-it-run" className="border-t border-paper-200 bg-paper px-6 py-20 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-[60ch]">
          <h2 className="text-balance text-[clamp(1.9rem,3.6vw,2.9rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
            See a run, start to finish.
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-ink-700">
            The actual product, not a mockup. Screens from a demo workspace with synthetic data.
          </p>
        </div>

        <ol className="mt-12 space-y-14 lg:space-y-16">
          {STEPS.map((s) => (
            <li
              key={s.n}
              className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14"
            >
              <div className="min-w-0">
                <span className="text-[12px] font-bold tabular-nums text-brand">{s.n}</span>
                <h3 className="mt-2 text-[20px] font-bold leading-snug tracking-tight text-ink">{s.title}</h3>
                <p className="mt-3 max-w-[44ch] text-[15px] leading-relaxed text-ink-700">{s.body}</p>
              </div>
              <figure className="min-w-0 overflow-hidden rounded-xl border border-paper-200 bg-paper-0 shadow-[0_18px_48px_-24px_rgba(20,22,60,0.35)]">
                <Image
                  src={s.src}
                  width={s.width}
                  height={s.height}
                  alt={s.alt}
                  sizes="(min-width: 1024px) 660px, 100vw"
                  loading="lazy"
                  quality={70}
                  className="h-auto w-full"
                />
              </figure>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
