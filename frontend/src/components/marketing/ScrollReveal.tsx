'use client'

import { ReactNode, useEffect, useRef, useState } from 'react'

interface ScrollRevealProps {
  children: ReactNode
  className?: string
  /** Seconds, as before (framer-motion API kept so callers don't change). */
  delay?: number
  direction?: 'up' | 'down' | 'left' | 'right'
}

const OFFSETS = {
  up: 'translate3d(0, 40px, 0)',
  down: 'translate3d(0, -40px, 0)',
  left: 'translate3d(40px, 0, 0)',
  right: 'translate3d(-40px, 0, 0)',
} as const

/**
 * Fade/slide a block in when it scrolls into view.
 *
 * CSS transition + IntersectionObserver (was framer-motion, ~37 KB on every
 * marketing route). Content is never hidden by default: the server renders it
 * visible, and only after mount — when motion is allowed and the block is still
 * below the fold — is it hidden and then revealed on intersection. So no-JS,
 * reduced-motion and already-on-screen content always shows, with no flash.
 * Transform/opacity only.
 */
export default function ScrollReveal({ children, className = '', delay = 0, direction = 'up' }: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'static' | 'hidden' | 'shown'>('static')

  useEffect(() => {
    const el = ref.current
    if (!el || typeof window === 'undefined' || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (el.getBoundingClientRect().top < window.innerHeight - 80) return

    setState('hidden')
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState('shown')
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -80px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const style =
    state === 'hidden'
      ? { opacity: 0, transform: OFFSETS[direction] }
      : state === 'shown'
        ? {
            opacity: 1,
            transform: 'none',
            transition: `opacity 600ms ease-out ${delay}s, transform 600ms ease-out ${delay}s`,
          }
        : undefined

  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  )
}
