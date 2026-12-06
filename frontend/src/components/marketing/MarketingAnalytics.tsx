'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { trackMarketingEvent } from '@/lib/marketing-analytics'

const DEPTHS = [25, 50, 75, 100] as const

/**
 * Mounted once in the marketing layout. Records a page view per route, every click on
 * an element with `data-cta` (its value is the CTA's position), and how far down the
 * page each visitor scrolls (25/50/75/100 %, each at most once per page view).
 * Renders nothing.
 */
export default function MarketingAnalytics() {
  const pathname = usePathname()

  useEffect(() => {
    trackMarketingEvent('page_view')

    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-cta]') as HTMLElement | null
      if (el?.dataset.cta) trackMarketingEvent('cta_click', { position: el.dataset.cta })
    }

    const reached = new Set<number>()
    let ticking = false
    const onScroll = () => {
      // A route change can fire scroll events (new page height) before this effect is
      // cleaned up; never attribute them to the page we are leaving.
      if (window.location.pathname !== pathname) return
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        ticking = false
        const doc = document.documentElement
        const scrollable = doc.scrollHeight - window.innerHeight
        const pct = scrollable > 0 ? ((window.scrollY + 1) / scrollable) * 100 : 100
        for (const d of DEPTHS) {
          if (pct >= d && !reached.has(d)) {
            reached.add(d)
            trackMarketingEvent('scroll_depth', { value: d })
          }
        }
      })
    }

    document.addEventListener('click', onClick, { capture: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.removeEventListener('click', onClick, { capture: true })
      window.removeEventListener('scroll', onScroll)
    }
  }, [pathname])

  return null
}
