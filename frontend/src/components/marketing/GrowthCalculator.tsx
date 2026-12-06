'use client'

import Link from 'next/link'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  DEFAULT_INPUTS,
  INPUT_LIMITS,
  PLAN_LIMITS,
  approx,
  project,
  usd,
  type GrowthInputs,
} from '@/lib/growth-model'

/**
 * Interactive growth calculator (CR-003 slice E). The visitor's own funnel rates,
 * projected week by week under the product's real sending rules (lib/growth-model).
 *
 * Chart follows the dataviz skill: one $ axis (revenue and plan cost share a unit),
 * 2px lines, a 10% area wash, end-dots with a 2px surface ring, a legend plus
 * direct end labels in text ink, a crosshair + tooltip on hover AND keyboard, and a
 * table view for screen readers. Palette validated: #4B4CE3 / #C2580A on #FFFFFF
 * (all six checks pass). No animation: inputs redraw the chart instantly.
 */

const REVENUE = '#4B4CE3'
const COST = '#C2580A'
// The chart is drawn at its real pixel width (ResizeObserver), so axis text stays
// 11-12px on a phone instead of shrinking with a scaled viewBox.
const H = 240
const PAD = { top: 16, right: 84, bottom: 30, left: 52 }

type NumericKey = keyof GrowthInputs

const CONTROLS: { key: NumericKey; label: string; unit: (v: number) => string; help?: string }[] = [
  { key: 'mailboxes', label: 'Mailboxes', unit: (v) => `${v}` },
  { key: 'replyRatePct', label: 'Reply rate', unit: (v) => `${v}%`, help: 'of emails sent' },
  { key: 'meetingRatePct', label: 'Replies that book a meeting', unit: (v) => `${v}%` },
  { key: 'closeRatePct', label: 'Meetings that become a deal', unit: (v) => `${v}%` },
  { key: 'salesCycleWeeks', label: 'Sales cycle', unit: (v) => `${v} wk`, help: 'first meeting to signed deal' },
]

/** Clean ticks: a 1/2/2.5/5 x 10^k step, about five intervals, top tick >= max. */
export function niceTicks(max: number): number[] {
  const target = max > 0 ? max / 5 : 250
  const exp = Math.pow(10, Math.floor(Math.log10(target)))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * exp).find((s) => s >= target) ?? 10 * exp
  const top = Math.max(step, Math.ceil(max / step) * step)
  const ticks: number[] = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v)
  return ticks
}

/** One style per axis (dataviz): compact on every tick once the axis reaches 10K. */
function axisTick(v: number, axisMax: number): string {
  if (axisMax >= 1_000_000) return `$${+(v / 1_000_000).toFixed(2)}M`
  if (axisMax >= 10_000) return `$${+(v / 1000).toFixed(1)}K`
  return `$${Math.round(v).toLocaleString('en-US')}`
}

function tick(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(v % 1_000_000 ? 1 : 0)}M`
  if (v >= 10_000) return `$${Math.round(v / 1000)}K`
  return `$${Math.round(v).toLocaleString('en-US')}`
}

export default function GrowthCalculator() {
  const [inputs, setInputs] = useState<GrowthInputs>(DEFAULT_INPUTS)
  const [hover, setHover] = useState<number | null>(null) // week index
  const svgRef = useRef<SVGSVGElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(640)
  const uid = useId()

  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const measure = () => setW(Math.max(300, Math.round(el.clientWidth)))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const p = useMemo(() => project(inputs), [inputs])
  const set = (key: NumericKey, value: number) => setInputs((prev) => ({ ...prev, [key]: value }))

  // ── geometry ──
  const weeklyCost = (p.planMonthlyCost * 12) / 52
  const costAt = (w: number) => weeklyCost * w
  const ticks = niceTicks(Math.max(p.totals.revenue, costAt(p.inputs.weeks)))
  const yMax = ticks[ticks.length - 1]
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (p.points.length <= 1 ? 0 : (i / (p.points.length - 1)) * plotW)
  const y = (v: number) => PAD.top + plotH - (v / yMax) * plotH
  const revLine = p.points.map((pt, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(pt.revenue).toFixed(1)}`).join('')
  const revArea = `${revLine}L${x(p.points.length - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`
  const costLine = p.points.map((pt, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(costAt(pt.week)).toFixed(1)}`).join('')
  const last = p.points.length - 1
  const showCost = p.planMonthlyCost > 0

  // End labels: keep them apart if the two lines finish close together.
  let revLabelY = y(p.totals.revenue)
  let costLabelY = y(costAt(p.inputs.weeks))
  if (showCost && Math.abs(revLabelY - costLabelY) < 16) {
    const mid = (revLabelY + costLabelY) / 2
    const up = p.totals.revenue >= costAt(p.inputs.weeks)
    revLabelY = mid + (up ? -9 : 9)
    costLabelY = mid + (up ? 9 : -9)
  }

  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    const box = svgRef.current?.getBoundingClientRect()
    if (!box) return
    const px = ((e.clientX - box.left) / box.width) * W
    const i = Math.round(((px - PAD.left) / plotW) * (p.points.length - 1))
    setHover(Math.max(0, Math.min(last, i)))
  }
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      setHover((h) => {
        const cur = h ?? (e.key === 'ArrowRight' ? -1 : last + 1)
        return Math.max(0, Math.min(last, cur + (e.key === 'ArrowRight' ? 1 : -1)))
      })
    } else if (e.key === 'Escape') setHover(null)
  }
  const hp = hover !== null ? p.points[hover] : null

  // Steady weekly replies once warm-up is done (what a week of waiting gives away).
  const steadyReplies = p.points.length >= 3 ? p.points[2].replies - p.points[1].replies : 0
  const planName = p.plan === 'free' ? 'Free' : p.plan === 'pro' ? 'Pro' : 'Max'

  const summary =
    `In ${p.inputs.weeks} weeks: ${approx(p.totals.meetings)} meetings, ${approx(p.totals.deals)} deals, ` +
    `${usd(p.totals.revenue)} in deal value, on the ${planName} plan.`

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-12">
      {/* ── Inputs ── */}
      <form className="min-w-0 space-y-5" onSubmit={(e) => e.preventDefault()} aria-label="Your numbers">
        {CONTROLS.map((c) => {
          const lim = INPUT_LIMITS[c.key]
          const id = `${uid}-${c.key}`
          return (
            <div key={c.key}>
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={id} className="text-[14px] font-semibold text-ink">
                  {c.label}
                  {c.help && <span className="ml-1.5 font-normal text-ink-500">({c.help})</span>}
                </label>
                <output htmlFor={id} className="text-[14px] font-bold tabular-nums text-ink">
                  {c.unit(inputs[c.key])}
                </output>
              </div>
              <input
                id={id}
                type="range"
                min={lim.min}
                max={lim.max}
                step={lim.step}
                value={inputs[c.key]}
                onChange={(e) => set(c.key, Number(e.target.value))}
                aria-valuetext={c.unit(inputs[c.key])}
                className="mt-2 h-11 w-full cursor-pointer accent-brand-600"
              />
            </div>
          )
        })}
        <div>
          <label htmlFor={`${uid}-deal`} className="text-[14px] font-semibold text-ink">
            Average deal value <span className="font-normal text-ink-500">(USD, first year)</span>
          </label>
          <input
            id={`${uid}-deal`}
            type="number"
            inputMode="numeric"
            min={INPUT_LIMITS.dealValue.min}
            max={INPUT_LIMITS.dealValue.max}
            step={INPUT_LIMITS.dealValue.step}
            value={inputs.dealValue}
            onChange={(e) => set('dealValue', Number(e.target.value))}
            className="mt-2 min-h-[44px] w-full rounded-lg border border-paper-200 bg-paper-0 px-3 text-[15px] tabular-nums text-ink focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/30"
          />
        </div>
        <p className="text-[13px] leading-relaxed text-ink-500">
          Plan this needs: <strong className="text-ink">{planName}</strong>
          {p.planMonthlyCost > 0 ? ` — ${usd(p.planMonthlyCost)}/mo` : ' — $0'} for {p.inputs.mailboxes}{' '}
          {p.inputs.mailboxes === 1 ? 'mailbox' : 'mailboxes'}.
          {p.quotaLimited &&
            ` ${planName} sends up to ${PLAN_LIMITS[p.plan].sendsPerMonth.toLocaleString('en-US')} emails a month, so volume is capped there.`}
        </p>
      </form>

      {/* ── Output ── */}
      <div className="min-w-0">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
          {[
            ['Emails sent', approx(p.totals.emails)],
            ['Replies', approx(p.totals.replies)],
            ['Meetings', approx(p.totals.meetings)],
            ['Deals', approx(p.totals.deals)],
          ].map(([k, v]) => (
            <div key={k} className="border-t border-paper-200 pt-2">
              <dt className="text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-500">{k}</dt>
              <dd className="mt-1 text-[20px] font-extrabold tabular-nums leading-tight text-ink">{v.replace('about ', '~')}</dd>
            </div>
          ))}
        </dl>

        <figure className="mt-6">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <span className="text-[15px] font-bold text-ink">
              Deal value won, week by week
              <span className="ml-2 font-normal text-ink-500">({p.inputs.weeks} weeks)</span>
            </span>
            <span className="flex items-center gap-4 text-[13px] text-ink-700" aria-hidden>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-[2px] w-4 rounded" style={{ background: REVENUE }} />
                Deal value
              </span>
              {showCost && (
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-[2px] w-4 rounded" style={{ background: COST }} />
                  Plan cost
                </span>
              )}
            </span>
          </figcaption>

          <div ref={boxRef} className="relative mt-3">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className="block h-auto w-full touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              role="img"
              aria-label={`${summary} Use left and right arrow keys to read each week.`}
              tabIndex={0}
              onPointerMove={onPointer}
              onPointerDown={onPointer}
              onPointerLeave={() => setHover(null)}
              onKeyDown={onKey}
              onBlur={() => setHover(null)}
            >
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#E7E8F0" strokeWidth={1} />
                  <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="#5A6580">
                    {axisTick(t, yMax)}
                  </text>
                </g>
              ))}
              {p.points.map((pt, i) =>
                i === 0 || i === last || (pt.week % (W < 480 ? 6 : 4) === 0 && last - i >= 2) ? (
                  <text key={pt.week} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="#5A6580">
                    Wk {pt.week}
                  </text>
                ) : null,
              )}

              <path d={revArea} fill={REVENUE} fillOpacity={0.1} />
              {showCost && (
                <path d={costLine} fill="none" stroke={COST} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              )}
              <path d={revLine} fill="none" stroke={REVENUE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

              {/* end-dots with a 2px surface ring + direct end labels in text ink */}
              {showCost && (
                <>
                  <circle cx={x(last)} cy={y(costAt(p.inputs.weeks))} r={4} fill={COST} stroke="#fff" strokeWidth={2} />
                  <text x={x(last) + 10} y={costLabelY} dy="0.32em" fontSize={12} fill="#2B3752">
                    {tick(costAt(p.inputs.weeks))} cost
                  </text>
                </>
              )}
              <circle cx={x(last)} cy={y(p.totals.revenue)} r={4} fill={REVENUE} stroke="#fff" strokeWidth={2} />
              <text x={x(last) + 10} y={revLabelY} dy="0.32em" fontSize={12} fontWeight={700} fill="#0B172E">
                {tick(p.totals.revenue)}
              </text>

              {hp && hover !== null && (
                <g pointerEvents="none">
                  <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke="#969DB0" strokeWidth={1} />
                  <circle cx={x(hover)} cy={y(hp.revenue)} r={4} fill={REVENUE} stroke="#fff" strokeWidth={2} />
                  {showCost && <circle cx={x(hover)} cy={y(costAt(hp.week))} r={4} fill={COST} stroke="#fff" strokeWidth={2} />}
                </g>
              )}
            </svg>

            {hp && hover !== null && (
              <div
                role="status"
                aria-label="Selected week"
                className="pointer-events-none absolute top-2 z-10 w-[190px] rounded-lg border border-paper-200 bg-paper-0 px-3 py-2.5 text-[12.5px] shadow-[0_8px_24px_-12px_rgba(11,23,46,0.35)]"
                style={
                  x(hover) / W > 0.55
                    ? { right: `${(1 - x(hover) / W) * 100 + 2}%` }
                    : { left: `${(x(hover) / W) * 100 + 2}%` }
                }
              >
                <p className="font-semibold text-ink-500">Week {hp.week}</p>
                <p className="mt-1 flex items-center gap-2">
                  <span aria-hidden className="inline-block h-[2px] w-3 rounded" style={{ background: REVENUE }} />
                  <strong className="tabular-nums text-ink">{usd(hp.revenue)}</strong>
                  <span className="text-ink-500">deal value</span>
                </p>
                {showCost && (
                  <p className="mt-0.5 flex items-center gap-2">
                    <span aria-hidden className="inline-block h-[2px] w-3 rounded" style={{ background: COST }} />
                    <strong className="tabular-nums text-ink">{usd(costAt(hp.week))}</strong>
                    <span className="text-ink-500">plan cost</span>
                  </p>
                )}
                <p className="mt-1.5 border-t border-paper-200 pt-1.5 tabular-nums text-ink-700">
                  {approx(hp.replies).replace('about ', '~')} replies · {approx(hp.meetings).replace('about ', '~')} meetings
                </p>
              </div>
            )}
          </div>

          {/* Table view: every value without hovering. sr-only sits on a wrapper div:
              a <table> ignores width:1px and sizes to its content, which widened the
              page to 453px on phones. */}
          <div className="sr-only">
          <table>
            <caption>Cumulative results by week</caption>
            <thead>
              <tr>
                <th scope="col">Week</th>
                <th scope="col">Emails</th>
                <th scope="col">Replies</th>
                <th scope="col">Meetings</th>
                <th scope="col">Deals</th>
                <th scope="col">Deal value</th>
                <th scope="col">Plan cost</th>
              </tr>
            </thead>
            <tbody>
              {p.points.map((pt) => (
                <tr key={pt.week}>
                  <th scope="row">{pt.week}</th>
                  <td>{Math.round(pt.emails)}</td>
                  <td>{Math.round(pt.replies)}</td>
                  <td>{pt.meetings.toFixed(1)}</td>
                  <td>{pt.deals.toFixed(1)}</td>
                  <td>{usd(pt.revenue)}</td>
                  <td>{usd(costAt(pt.week))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </figure>

        <p aria-live="polite" className="mt-5 text-[16px] font-semibold leading-snug text-ink">
          {summary}{' '}
          <span className="font-normal text-ink-700">
            {p.planMonthlyCost === 0
              ? 'Nothing to pay back on Free.'
              : p.paybackWeek
                ? `Deal value covers the plan cost by week ${p.paybackWeek}.`
                : `At these numbers, deal value doesn't cover the plan cost within ${p.inputs.weeks} weeks.`}
          </span>
        </p>
        {steadyReplies >= 1 && (
          <p className="mt-3 text-[15px] leading-relaxed text-ink-700">
            Every week you wait, {approx(steadyReplies)} replies like these go to whoever reached those
            companies first.
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link
            href="/signup"
            data-cta="growth"
            className="rounded-lg bg-brand-600 px-5 py-3 text-[15px] font-semibold text-white transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:bg-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600"
          >
            Start free
          </Link>
          <p className="text-[12.5px] leading-relaxed text-ink-500">
            Your numbers, not our claim. Assumes 5 sending days a week, new mailboxes warming up from 2
            to 30 sends a day, and meetings booked the week after a reply.
          </p>
        </div>
      </div>
    </div>
  )
}
