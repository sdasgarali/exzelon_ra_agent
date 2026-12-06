import ZoomableShot, { type Callout } from './ZoomableShot'

/**
 * Product proof — the real app, not a mockup.
 *
 * Three screenshots of the live UI taken from a demo workspace filled with
 * synthetic data (fictional employers on reserved .example domains, non-IT roles
 * in target industries; see Plan_Landing_Page_CRO.md slice 3). Owned assets, so no
 * third-party licence applies. They follow one overnight run in order: what was
 * sourced, what was filtered out before any credit was spent, and the replies.
 *
 * Inline, each shows a crop of its key region (`*-key.webp`, cut from the same
 * screenshot) at a readable size with numbered callouts placed in the gaps beside
 * what they point at (never on top of it); the full screen opens in
 * a zoom dialog. Desktop alternates image left/right. Pre-sized AVIF/WebP with
 * explicit dimensions → no layout shift; lazy below the fold.
 */
interface Step {
  n: string
  title: string
  body: string
  /** Image stem in /images/product (variants: <name>-key-<w>, <name>-<w>). */
  name: string
  width: number
  height: number
  fullHeight: number
  alt: string
  callouts: Callout[]
}

const STEPS: Step[] = [
  {
    n: '01',
    title: 'Fresh postings, already qualified',
    body: 'Every morning starts with employers that are hiring right now — in your industries, under your headcount ceiling, with the salary band and source on every row.',
    name: 'leads-sourced',
    width: 1545,
    height: 1020,
    fullHeight: 1115,
    alt: 'NeuraLeads Leads screen: job postings from fictional employers such as Ridgeview Logistics and Harbor Point Health, with salary range, state, posting date and source, and status counts for new, enriched, validated and sent.',
    callouts: [
      { x: 11.3, y: 20.1, text: 'Where every posting is in the pipeline: new, enriched, validated, sent.' },
      { x: 31.7, y: 44.5, text: 'Salary band and state on every row.' },
      { x: 76.7, y: 56.9, text: 'The job board each posting came from.' },
    ],
  },
  {
    n: '02',
    title: 'A run report before anything sends',
    body: 'See exactly what the run kept and what it threw away — duplicates and out-of-ICP employers are removed before a single credit is spent on enrichment.',
    name: 'run-report',
    width: 1545,
    height: 785,
    fullHeight: 1365,
    alt: 'Pipeline Run Report: 142 new leads added from 259 discovered, 61 duplicates filtered, and a per-source breakdown for JSearch and TheirStack with retrieved, new, duplicate and excluded counts.',
    callouts: [
      { x: 30.4, y: 25.5, text: '142 new leads kept out of 259 discovered.' },
      { x: 33, y: 41.8, text: 'Duplicates filtered before any enrichment credit is spent.' },
      { x: 88.4, y: 69, text: 'Out-of-ICP employers excluded, counted per source.' },
    ],
  },
  {
    n: '03',
    title: 'Replies sorted for you',
    body: 'Answers land in one inbox across every mailbox, already labelled — interested, question, out of office, not interested — with the contact and company beside the thread.',
    name: 'inbox-replies',
    width: 1520,
    height: 710,
    fullHeight: 1122,
    alt: 'Unified inbox with four reply threads labelled Interested, Question, Out of Office and Not Interested, an open conversation with a fictional Chief Nursing Officer, and the contact details panel.',
    callouts: [
      { x: 30.5, y: 31, text: 'Each reply labelled by intent.' },
      { x: 34.2, y: 76, text: 'The whole thread, sent and received, in one view.' },
      { x: 74.2, y: 41.5, text: 'Contact and company beside the conversation.' },
    ],
  },
]

export default function SeeItRun() {
  return (
    <section id="see-it-run" className="border-t border-paper-200 bg-paper px-6 py-14 md:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-[60ch]">
          <h2 className="text-balance text-[clamp(1.9rem,3.6vw,2.9rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
            See a run, start to finish.
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-ink-700">
            The actual product, not a mockup. Screens from a demo workspace with synthetic data.
          </p>
        </div>

        <ol className="mt-8 space-y-12 md:mt-12 md:space-y-16 lg:space-y-20">
          {STEPS.map((s, i) => {
            const flip = i % 2 === 1
            return (
              <li
                key={s.n}
                className={`grid grid-cols-1 items-center gap-5 md:gap-8 lg:gap-12 ${
                  flip
                    ? 'lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.75fr)]'
                    : 'lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.6fr)]'
                }`}
              >
                <div className={`min-w-0 ${flip ? 'lg:order-2' : ''}`}>
                  <span className="text-[12px] font-bold tabular-nums text-brand">{s.n}</span>
                  <h3 className="mt-2 text-[20px] font-bold leading-snug tracking-tight text-ink">{s.title}</h3>
                  <p className="mt-3 hidden max-w-[44ch] text-[15px] leading-relaxed text-ink-700 md:block">{s.body}</p>
                  <ol className="mt-4 space-y-2 md:mt-5 md:space-y-2.5">
                    {s.callouts.map((c, k) => (
                      <li key={k} className="flex gap-3 text-[14px] leading-snug text-ink-700">
                        <span
                          aria-hidden
                          className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white"
                        >
                          {k + 1}
                        </span>
                        {c.text}
                      </li>
                    ))}
                  </ol>
                </div>
                <figure className={`min-w-0 ${flip ? 'lg:order-1' : ''}`}>
                  <ZoomableShot
                    name={s.name}
                    width={s.width}
                    height={s.height}
                    fullHeight={s.fullHeight}
                    alt={s.alt}
                    callouts={s.callouts}
                  />
                </figure>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
