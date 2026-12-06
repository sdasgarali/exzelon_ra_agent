'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'

/**
 * Loads the growth calculator's JS only when its section nears the viewport
 * (CR-003 R5: the landing LCP budget is 2.0 s on mobile and the calculator is
 * well below the fold). The placeholder reserves roughly the calculator's height
 * so nothing below it jumps when it mounts.
 */
const GrowthCalculator = dynamic(() => import('./GrowthCalculator'), { ssr: false })

export default function LazyGrowthCalculator() {
  const ref = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setShow(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true)
          io.disconnect()
        }
      },
      { rootMargin: '400px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={ref} className={show ? '' : 'min-h-[1150px] sm:min-h-[980px] lg:min-h-[560px]'}>
      {show && <GrowthCalculator />}
    </div>
  )
}
