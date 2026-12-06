import LazyGrowthCalculator from './LazyGrowthCalculator'

/** "What it could do for you" — the interactive growth calculator (CR-003 slice E). */
export default function GrowthSection() {
  return (
    <section id="growth" className="border-t border-paper-200 bg-paper-0 px-6 py-14 md:py-20 lg:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-[62ch]">
          <h2 className="text-balance text-[clamp(1.9rem,3.6vw,2.9rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
            See what steady outbound adds up to.
          </h2>
          <p className="mt-5 text-[17px] leading-relaxed text-ink-700">
            Put in your own numbers. The projection uses the product&apos;s real limits: warm-up for
            new mailboxes, 30 sends per mailbox a day, and your plan&apos;s monthly cap.
          </p>
        </div>
        <div className="mt-8 md:mt-12">
          <LazyGrowthCalculator />
        </div>
      </div>
    </section>
  )
}
