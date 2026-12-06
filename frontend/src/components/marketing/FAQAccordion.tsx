import { ChevronDown } from 'lucide-react'
import ScrollReveal from './ScrollReveal'

interface FAQItem {
  question: string
  answer: string
}

interface FAQAccordionProps {
  items: FAQItem[]
  title?: string
}

/**
 * FAQ list on the dark marketing ground (pricing page).
 *
 * Native <details>/<summary> instead of framer-motion: keyboard and screen-reader
 * accessible with no JS, and the answer text is in the HTML for crawlers.
 */
export default function FAQAccordion({ items, title = 'Frequently Asked Questions' }: FAQAccordionProps) {
  return (
    <section className="py-20 px-6">
      <div className="max-w-3xl mx-auto">
        <ScrollReveal>
          <h2 className="text-3xl md:text-4xl font-bold text-white text-center mb-12">{title}</h2>
        </ScrollReveal>
        <div className="space-y-3">
          {items.map((item, i) => (
            <ScrollReveal key={item.question} delay={i * 0.05}>
              <details className="group marketing-card-glow rounded-xl overflow-hidden">
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between px-6 py-5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-400 [&::-webkit-details-marker]:hidden">
                  <span className="text-white font-medium pr-4">{item.question}</span>
                  <ChevronDown
                    aria-hidden
                    className="w-5 h-5 text-slate-400 flex-shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <div className="px-6 pb-5 text-slate-400 leading-relaxed">{item.answer}</div>
              </details>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
