/**
 * Growth calculator model (CR-003 slice E): the visitor's own funnel numbers,
 * projected week by week under the product's real sending rules.
 *
 * Product facts used (drift-tested in lib/__tests__/growth-model.test.ts):
 * - 30 sends per mailbox per day at most (backend settings.DAILY_SEND_LIMIT)
 * - new mailboxes warm up on the "General / Corporate" ramp
 *   (backend services/warmup/domain_reputation.py ISP_PROFILES["other"])
 * - plan caps on mailboxes and monthly sends (backend core/plans.py PLAN_MATRIX)
 *
 * Everything else (reply, meeting and close rates, deal value, sales cycle) is the
 * visitor's input. The output is their projection, never our claim.
 */
import { PLAN_PRICES } from './plan-catalog'

export const DAILY_SENDS_PER_MAILBOX = 30
/** Sends per mailbox on sending day 1, 2, 3 … then the last value. */
export const WARMUP_RAMP = [2, 5, 8, 12, 16, 20, 25, 30]
export const SENDING_DAYS_PER_WEEK = 5
/** A reply turns into a meeting the week after it arrives. */
export const MEETING_LAG_WEEKS = 1

export type GrowthPlan = 'free' | 'pro' | 'max'

export const PLAN_LIMITS: Record<GrowthPlan, { mailboxes: number; sendsPerMonth: number }> = {
  free: { mailboxes: 1, sendsPerMonth: 500 },
  pro: { mailboxes: 25, sendsPerMonth: 25_000 },
  max: { mailboxes: 1_000, sendsPerMonth: 150_000 },
}

export interface GrowthInputs {
  mailboxes: number
  sendsPerMailboxPerDay: number
  /** % of emails that get a reply. */
  replyRatePct: number
  /** % of replies that become a meeting. */
  meetingRatePct: number
  /** % of meetings that become a deal. */
  closeRatePct: number
  /** Average first-year value of one deal, USD. */
  dealValue: number
  /** Weeks from first meeting to signed deal. */
  salesCycleWeeks: number
  weeks: number
}

export const DEFAULT_INPUTS: GrowthInputs = {
  mailboxes: 3,
  sendsPerMailboxPerDay: 30,
  replyRatePct: 3,
  meetingRatePct: 25,
  closeRatePct: 20,
  dealValue: 5000,
  salesCycleWeeks: 4,
  weeks: 12,
}

/** Bounds for the input controls; the model clamps to the same. */
export const INPUT_LIMITS: Record<keyof GrowthInputs, { min: number; max: number; step: number }> = {
  mailboxes: { min: 1, max: 50, step: 1 },
  sendsPerMailboxPerDay: { min: 1, max: DAILY_SENDS_PER_MAILBOX, step: 1 },
  replyRatePct: { min: 0, max: 20, step: 0.5 },
  meetingRatePct: { min: 0, max: 100, step: 5 },
  closeRatePct: { min: 0, max: 100, step: 5 },
  dealValue: { min: 0, max: 500_000, step: 500 },
  salesCycleWeeks: { min: 0, max: 26, step: 1 },
  weeks: { min: 4, max: 26, step: 1 },
}

export interface WeekPoint {
  week: number
  /** Cumulative, as expected values (not rounded). */
  emails: number
  replies: number
  meetings: number
  deals: number
  revenue: number
}

export interface Projection {
  inputs: GrowthInputs
  plan: GrowthPlan
  planMonthlyCost: number
  /** True when the plan's monthly send quota, not the mailboxes, limits volume. */
  quotaLimited: boolean
  points: WeekPoint[]
  totals: WeekPoint
  /** Plan cost over the projected weeks. */
  planCostOverPeriod: number
  /** First week cumulative revenue covers cumulative plan cost; null if never. */
  paybackWeek: number | null
}

const clamp = (v: number, min: number, max: number) =>
  Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min

export function clampInputs(raw: GrowthInputs): GrowthInputs {
  const out = { ...raw }
  for (const key of Object.keys(INPUT_LIMITS) as (keyof GrowthInputs)[]) {
    out[key] = clamp(raw[key], INPUT_LIMITS[key].min, INPUT_LIMITS[key].max)
  }
  out.mailboxes = Math.round(out.mailboxes)
  out.weeks = Math.round(out.weeks)
  out.salesCycleWeeks = Math.round(out.salesCycleWeeks)
  return out
}

/** Cheapest plan that allows this many mailboxes. */
export function planFor(mailboxes: number): GrowthPlan {
  if (mailboxes <= PLAN_LIMITS.free.mailboxes) return 'free'
  if (mailboxes <= PLAN_LIMITS.pro.mailboxes) return 'pro'
  return 'max'
}

/** Sends one mailbox can make in a given week, respecting warm-up and the daily cap. */
export function mailboxWeeklySends(week: number, perDay: number): number {
  let total = 0
  for (let d = 0; d < SENDING_DAYS_PER_WEEK; d++) {
    const day = (week - 1) * SENDING_DAYS_PER_WEEK + d // 0-based sending day
    const ramp = WARMUP_RAMP[Math.min(day, WARMUP_RAMP.length - 1)]
    total += Math.min(ramp, perDay, DAILY_SENDS_PER_MAILBOX)
  }
  return total
}

export function project(raw: GrowthInputs): Projection {
  const inputs = clampInputs(raw)
  const plan = planFor(inputs.mailboxes)
  const weeklyQuota = (PLAN_LIMITS[plan].sendsPerMonth * 12) / 52
  const planMonthlyCost = PLAN_PRICES[plan].monthly ?? 0
  const weeklyPlanCost = (planMonthlyCost * 12) / 52

  const reply = inputs.replyRatePct / 100
  const meet = inputs.meetingRatePct / 100
  const close = inputs.closeRatePct / 100

  // Per-week (not cumulative) flows, so lags can shift them.
  const weeklyReplies: number[] = []
  const weeklyMeetings: number[] = []
  let quotaLimited = false

  const points: WeekPoint[] = []
  let emails = 0, replies = 0, meetings = 0, deals = 0
  let paybackWeek: number | null = null

  for (let w = 1; w <= inputs.weeks; w++) {
    const capacity = inputs.mailboxes * mailboxWeeklySends(w, inputs.sendsPerMailboxPerDay)
    const sent = Math.min(capacity, weeklyQuota)
    if (capacity > weeklyQuota) quotaLimited = true

    const r = sent * reply
    weeklyReplies.push(r)
    const m = (weeklyReplies[w - 1 - MEETING_LAG_WEEKS] ?? 0) * meet
    weeklyMeetings.push(m)
    const d = (weeklyMeetings[w - 1 - inputs.salesCycleWeeks] ?? 0) * close

    emails += sent
    replies += r
    meetings += m
    deals += d
    const revenue = deals * inputs.dealValue
    points.push({ week: w, emails, replies, meetings, deals, revenue })

    if (paybackWeek === null && weeklyPlanCost * w > 0 && revenue >= weeklyPlanCost * w) paybackWeek = w
  }

  return {
    inputs,
    plan,
    planMonthlyCost,
    quotaLimited,
    points,
    totals: points[points.length - 1],
    planCostOverPeriod: weeklyPlanCost * inputs.weeks,
    paybackWeek,
  }
}

/** "about 4", "under 1", "about 1,250": honest rounding for expected values. */
export function approx(n: number): string {
  if (n <= 0) return '0'
  if (n < 1) return 'under 1'
  return `about ${Math.round(n).toLocaleString('en-US')}`
}

export function usd(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`
}
