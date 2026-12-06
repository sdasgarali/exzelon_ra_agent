import Link from 'next/link'

/**
 * A quiet conversion point between sections.
 *
 * Before: the page had a signup CTA in the hero and the closing band only — about
 * 4,100 px apart on desktop and 7,000 px on mobile. This sits after each major
 * argument so a convinced reader never has to scroll back up to act.
 *
 * `data-cta` names the position for click tracking (see lib/marketing-analytics).
 */
export default function InlineCTA({
  position,
  lead,
  tone = 'paper',
}: {
  /** Tracking name for this placement, e.g. "after-specs". */
  position: string
  /** One short line that ties the section just read to the action. */
  lead: string
  /** Background of the section this follows. */
  tone?: 'paper' | 'paper-100'
}) {
  return (
    <div className={`px-6 pb-12 md:pb-16 lg:pb-20 ${tone === 'paper-100' ? 'bg-paper-100' : 'bg-paper'}`}>
      <div className="mx-auto flex max-w-7xl flex-col gap-4 border-t border-paper-200 pt-6 sm:flex-row md:pt-8 sm:items-center sm:justify-between">
        {/* Phones keep the button and the promise; the sticky bar is always on screen there,
            so the lead sentence shows from sm up to keep the page short. */}
        <p className="hidden max-w-[56ch] text-[15px] leading-relaxed text-ink-700 sm:block">{lead}</p>
        <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3">
          <Link
            href="/signup"
            data-cta={position}
            className="rounded-lg bg-brand-600 px-5 py-3 text-[15px] font-semibold text-white transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
          >
            Start free
          </Link>
          <span className="text-[13px] text-ink-500">Free plan · no credit card</span>
        </div>
      </div>
    </div>
  )
}
