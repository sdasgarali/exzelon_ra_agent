'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

/**
 * Persistent signup bar for phones (hidden from `md` up).
 *
 * On a 360 px screen the page is ~8,000 px tall and the navbar's CTA sits behind the
 * menu, so between the hero and the closing band there was no way to act. The bar
 * appears once the hero CTA has scrolled away and hides again while the closing
 * band (which has its own CTA) is on screen — never two "Start free" buttons at once.
 *
 * Watches `#hero-cta` and `#close-cta`. Without IntersectionObserver it stays hidden.
 */
export default function StickyMobileCTA() {
  const [heroGone, setHeroGone] = useState(false)
  const [closeShown, setCloseShown] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return
    const hero = document.getElementById('hero-cta')
    const close = document.getElementById('close-cta')
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === hero) setHeroGone(!e.isIntersecting && e.boundingClientRect.top < 0)
        if (e.target === close) setCloseShown(e.isIntersecting)
      }
    })
    if (hero) io.observe(hero)
    if (close) io.observe(close)
    return () => io.disconnect()
  }, [])

  const show = heroGone && !closeShown

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-paper-200 bg-paper-0/95 px-4 pt-3 shadow-[0_-4px_16px_rgba(16,18,40,0.08)] backdrop-blur transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none md:hidden ${
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0'
      }`}
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      aria-hidden={!show}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] leading-tight text-ink-700">
          <strong className="block text-[14px] text-ink">Free plan</strong>
          No credit card · no per-seat fees
        </span>
        <Link
          href="/signup"
          data-cta="sticky-mobile"
          tabIndex={show ? 0 : -1}
          className="shrink-0 rounded-lg bg-brand-600 px-5 py-3 text-[15px] font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        >
          Start free
        </Link>
      </div>
    </div>
  )
}
