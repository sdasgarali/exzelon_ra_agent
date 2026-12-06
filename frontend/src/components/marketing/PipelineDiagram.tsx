'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * The funnel, drawn to scale.
 *
 * Every stage below is a real stage in the pipeline (`services/pipelines/`) and
 * every capability figure is real config: 10 job-source adapters, 3-layer dedup,
 * 7 contact providers, 7 validation providers, the 10 ordered checks in
 * `services/send_gate.py`, and DAILY_SEND_LIMIT = 30/mailbox/day.
 *
 * The volumes are an illustrative overnight run, labelled as such in the UI —
 * they are not measured customer results. The bar widths are computed from those
 * numbers rather than eyeballed, so the taper is honest: the shape you see IS
 * the ratio.
 */

export interface Stage {
  /** Stage name as it appears in the pipeline. */
  label: string
  /** What the stage does, in one clause. */
  detail: string
  /** Records leaving this stage. */
  kept: number
  /** Records this stage removed (0 for stages that only add). */
  dropped?: number
  /** Shown right-aligned — the real capability behind the stage. */
  meta: string
}

const STAGES: Stage[] = [
  {
    label: 'Sourced',
    detail: '10 job boards, queried in parallel',
    kept: 4000,
    meta: '10 adapters',
  },
  {
    label: 'Deduplicated',
    detail: 'external job ID → employer LinkedIn → company + title + state',
    kept: 2760,
    dropped: 1240,
    meta: '3 layers',
  },
  {
    label: 'Company gate',
    detail: 'over headcount ceiling, excluded industry, or confidential employer',
    kept: 812,
    dropped: 1948,
    meta: '22 target industries',
  },
  {
    label: 'Validated',
    detail: 'contacts discovered, then every address verified before it can queue',
    kept: 470,
    dropped: 1430,
    meta: '7 providers',
  },
  {
    label: 'Cleared to send',
    detail: 'suppression, cooldown, per-company cap, fatigue, domain throttle',
    kept: 30,
    dropped: 440,
    meta: '10 ordered checks',
  },
]

const MAX = STAGES[0].kept
/** Bars at least this wide (%) carry their count inside; narrower ones put it outside-right. */
const LABEL_INSIDE_MIN = 25
const MIN_BAR = 1.6 // floor % so the final stage stays visible

function pct(n: number) {
  return Math.max(MIN_BAR, (n / MAX) * 100)
}

/* ── Record flow ────────────────────────────────────────────────────────────
   Dots are records moving through the run. On every bar some pass the gate at the
   end of the fill; the rest stop there and fall out. The share that falls is the
   stage's real drop share (dropped / (kept + dropped)), on a scale of 4 dots, so
   the company gate and the send gate visibly shed the most. Illustrative, like the
   volumes, and labelled as such under the diagram. */
const CYCLE_MS = 3400
const GROW_MS = 900 // matches pipe-grow; dots start once a bar has finished growing
const PASS_DOTS = 2

function dropDots(s: Stage) {
  if (!s.dropped) return 0
  return Math.min(4, Math.max(1, Math.round((4 * s.dropped) / (s.kept + s.dropped))))
}

function RecordFlow({
  stage,
  index,
  width,
  dotClass,
  rejectClass,
  playing,
}: {
  stage: Stage
  index: number
  width: number
  dotClass: string
  rejectClass: string
  playing: boolean
}) {
  const drops = dropDots(stage)
  const total = PASS_DOTS + drops
  const start = GROW_MS + index * 110
  // Interleave passing and dropped records so the bar reads as one stream.
  const kinds: boolean[] = []
  for (let pass = PASS_DOTS, drop = drops; pass + drop > 0; ) {
    if (pass > 0) { kinds.push(false); pass-- }
    if (drop > 0) { kinds.push(true); drop-- }
  }
  const dots = kinds.map((isDrop, k) => ({
    drop: isDrop,
    delay: start + Math.round((k / total) * CYCLE_MS),
  }))
  const state = playing ? 'running' : 'paused'
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {dots.map((d, k) => (
        <div
          key={k}
          className="absolute inset-y-0 left-0"
          style={{
            width: `${width}%`,
            transform: 'translate3d(-100%,0,0)',
            animation: `${d.drop ? 'rec-lane-drop' : 'rec-lane-pass'} ${CYCLE_MS}ms ${
              d.drop ? 'cubic-bezier(0.3,0.6,0.4,1)' : 'linear'
            } ${d.delay}ms infinite both`,
            animationPlayState: state,
          }}
        >
          <span
            className={`absolute right-0 h-[7px] w-[7px] rounded-full ${dotClass}`}
            style={{
              top: 'calc(100% - 10px)',
              opacity: 0,
              animation: `${d.drop ? 'rec-dot-drop-in' : 'rec-dot-pass'} ${CYCLE_MS}ms linear ${d.delay}ms infinite both`,
              animationPlayState: state,
            }}
          />
          {d.drop && (
            <span
              className={`absolute right-0 h-[7px] w-[7px] rounded-full ${rejectClass}`}
                style={{
                  top: 'calc(100% - 10px)',
                opacity: 0,
                animation: `rec-dot-drop-out ${CYCLE_MS}ms linear ${d.delay}ms infinite both`,
                animationPlayState: state,
              }}
            />
          )}
        </div>
      ))}
    </div>
  )
}

interface PipelineDiagramProps {
  /** 'brand' = sits on the indigo drench. 'paper' = sits on the light ground. */
  tone?: 'brand' | 'paper'
  className?: string
}

export default function PipelineDiagram({ tone = 'brand', className = '' }: PipelineDiagramProps) {
  const onBrand = tone === 'brand'
  const ref = useRef<HTMLDivElement>(null)
  // Bars render at full width by default and only animate when we know motion is
  // wanted — a reveal must never be the thing that makes content visible.
  const [run, setRun] = useState(false)
  // The record flow loops, so it pauses whenever the diagram is off screen.
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting)
        if (entry.isIntersecting) setRun(true)
      },
      { threshold: 0.25 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const track = onBrand ? 'bg-white/12' : 'bg-paper-200'
  const fill = onBrand ? 'bg-white' : 'bg-brand'
  const labelC = onBrand ? 'text-white' : 'text-ink'
  const detailC = onBrand ? 'text-white/75' : 'text-ink-500'
  const metaC = onBrand ? 'text-white/70' : 'text-ink-300'
  const numC = onBrand ? 'text-white' : 'text-ink'
  const dropC = onBrand ? 'text-[#FFB3A0]' : 'text-signal'
  const rule = onBrand ? 'border-white/12' : 'border-paper-200'
  // The payoff stage (30 / mailbox / day). Amber is 5.5:1 on brand-600.
  const accentText = onBrand ? 'text-[#FFD27A]' : 'text-brand'
  const accentFill = onBrand ? 'bg-[#FFD27A]' : 'bg-brand'

  return (
    <div ref={ref} className={className}>
      <ol className="space-y-0">
        {STAGES.map((s, i) => {
          const width = pct(s.kept)
          const isLast = i === STAGES.length - 1
          return (
            <li
              key={s.label}
              className={`border-t ${rule} py-3 first:border-t-0 first:pt-0 md:py-4`}
            >
              <div className="flex items-baseline justify-between gap-4">
                <span className={`text-[13px] font-semibold tracking-tight ${isLast ? accentText : labelC}`}>
                  {s.label}
                </span>
                <span className={`shrink-0 text-[11px] tabular-nums ${metaC}`}>
                  {s.meta}
                  {/* Phones: the drop count joins this line (its own row is md+ only) */}
                  {s.dropped ? (
                    <span className={`ml-2 font-medium md:hidden ${dropC}`}>−{s.dropped.toLocaleString()}</span>
                  ) : null}
                </span>
              </div>

              {/* Bar — width is the real ratio of records surviving this stage */}
              <div className="relative mt-2 h-8 w-full md:mt-2.5">
                <div className={`absolute inset-0 rounded-[3px] ${track}`} />
                <div
                  className={`absolute inset-y-0 left-0 origin-left rounded-[3px] ${isLast ? accentFill : fill}`}
                  style={{
                    width: `${width}%`,
                    animation: run
                      ? `pipe-grow 900ms cubic-bezier(0.16,1,0.3,1) ${i * 110}ms both`
                      : undefined,
                  }}
                />
                {/* Records flowing through this stage (motion users only) */}
                {run && (
                  <RecordFlow
                    stage={s}
                    index={i}
                    width={width}
                    dotClass={onBrand ? 'bg-brand-600' : 'bg-white'}
                    rejectClass={onBrand ? 'bg-[#FFB3A0]' : 'bg-signal'}
                    playing={visible}
                  />
                )}
                {/* One rule for every stage: wide bars carry the count inside (top-left,
                    above the record dots), narrow bars put it outside-right. */}
                {isLast ? (
                  <span
                    className="absolute inset-y-0 flex items-center gap-2 tabular-nums"
                    style={{ left: `calc(${width}% + 0.625rem)` }}
                  >
                    <span className={`text-[26px] font-extrabold leading-none tracking-tight ${accentText}`}>
                      {s.kept.toLocaleString()}
                    </span>
                    <span className={`text-[13px] font-semibold ${labelC}`}>per mailbox, per day</span>
                  </span>
                ) : width >= LABEL_INSIDE_MIN ? (
                  <span
                    className={`absolute left-0 top-0 pl-3 pt-[5px] text-[13px] font-bold leading-4 tabular-nums ${
                      onBrand ? 'text-brand-700' : 'text-white'
                    }`}
                  >
                    {s.kept.toLocaleString()}
                  </span>
                ) : (
                  <span
                    className={`absolute top-0 pt-[5px] text-[13px] font-bold leading-4 tabular-nums ${numC}`}
                    style={{ left: `calc(${width}% + 0.5rem)` }}
                  >
                    {s.kept.toLocaleString()}
                  </span>
                )}
              </div>

              <div className="mt-2 hidden items-start justify-between gap-4 md:flex">
                <p className={`max-w-[46ch] text-[12px] leading-snug ${detailC}`}>{s.detail}</p>
                {s.dropped ? (
                  <span className={`shrink-0 text-[12px] font-medium tabular-nums ${dropC}`}>
                    −{s.dropped.toLocaleString()}
                  </span>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>

      <p className={`mt-5 border-t ${rule} pt-3 text-[11px] leading-relaxed ${metaC}`}>
        Stage names, provider counts and the 30/mailbox/day ceiling are the product&rsquo;s real
        configuration. Volumes are illustrative and vary by ICP.
      </p>
    </div>
  )
}
