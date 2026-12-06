import * as fs from 'fs'
import * as path from 'path'
import {
  DAILY_SENDS_PER_MAILBOX,
  DEFAULT_INPUTS,
  PLAN_LIMITS,
  WARMUP_RAMP,
  approx,
  clampInputs,
  mailboxWeeklySends,
  planFor,
  project,
  usd,
} from '../growth-model'

const backend = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../../../../backend/app', rel), 'utf8')

describe('growth model — product facts (drift guard)', () => {
  it('daily cap matches settings.DAILY_SEND_LIMIT', () => {
    expect(backend('core/config.py')).toMatch(new RegExp(`DAILY_SEND_LIMIT: int = ${DAILY_SENDS_PER_MAILBOX}\\b`))
  })

  it('warm-up ramp matches the "other" ISP profile', () => {
    const block = backend('services/warmup/domain_reputation.py').match(
      /"other": \{[\s\S]*?"recommended_daily_ramp": \[([^\]]*)\]/,
    )
    expect(block).not.toBeNull()
    expect(block![1].split(',').map((n) => Number(n.trim()))).toEqual(WARMUP_RAMP)
  })

  it('plan mailbox and send caps match PLAN_MATRIX', () => {
    const plans = backend('core/plans.py')
    for (const key of ['free', 'pro', 'max'] as const) {
      const block = plans.match(new RegExp(`key="${key}"[\\s\\S]*?send_quota_per_month=([\\d_]+)[\\s\\S]*?max_mailboxes=([\\d_]+)`))
      expect(block).not.toBeNull()
      expect(PLAN_LIMITS[key].sendsPerMonth).toBe(Number(block![1].replace(/_/g, '')))
      expect(PLAN_LIMITS[key].mailboxes).toBe(Number(block![2].replace(/_/g, '')))
    }
  })
})

describe('growth model — maths', () => {
  it('warms a mailbox up before it reaches 30 a day', () => {
    expect(mailboxWeeklySends(1, 30)).toBe(2 + 5 + 8 + 12 + 16)
    expect(mailboxWeeklySends(2, 30)).toBe(20 + 25 + 30 + 30 + 30)
    expect(mailboxWeeklySends(3, 30)).toBe(150)
    expect(mailboxWeeklySends(3, 10)).toBe(50) // visitor's own lower cap wins
  })

  it('picks the cheapest plan that allows the mailboxes', () => {
    expect(planFor(1)).toBe('free')
    expect(planFor(2)).toBe('pro')
    expect(planFor(25)).toBe('pro')
    expect(planFor(26)).toBe('max')
  })

  it('caps sending at the plan quota (Free = 500 a month)', () => {
    const p = project({ ...DEFAULT_INPUTS, mailboxes: 1 })
    expect(p.plan).toBe('free')
    expect(p.quotaLimited).toBe(true)
    const weeklyQuota = (500 * 12) / 52
    expect(p.points[5].emails - p.points[4].emails).toBeCloseTo(weeklyQuota)
    expect(p.planMonthlyCost).toBe(0)
    expect(p.paybackWeek).toBeNull() // nothing to pay back on Free
  })

  it('lags meetings one week behind replies and deals by the sales cycle', () => {
    const p = project({ ...DEFAULT_INPUTS, salesCycleWeeks: 4 })
    expect(p.points[0].replies).toBeGreaterThan(0)
    expect(p.points[0].meetings).toBe(0)
    expect(p.points[1].meetings).toBeGreaterThan(0)
    // first meetings in week 2 -> first deals in week 2 + 4 = 6
    expect(p.points[4].deals).toBe(0)
    expect(p.points[5].deals).toBeGreaterThan(0)
  })

  it('is cumulative and never decreases', () => {
    const p = project(DEFAULT_INPUTS)
    for (let i = 1; i < p.points.length; i++) {
      for (const k of ['emails', 'replies', 'meetings', 'deals', 'revenue'] as const) {
        expect(p.points[i][k]).toBeGreaterThanOrEqual(p.points[i - 1][k])
      }
    }
    expect(p.totals).toBe(p.points[p.points.length - 1])
    expect(p.points).toHaveLength(12)
  })

  it('works out the default case by hand', () => {
    // 3 mailboxes on Pro: wk1 129, wk2 405, then 450/week. Quota 25k/mo is not binding.
    const p = project(DEFAULT_INPUTS)
    expect(p.plan).toBe('pro')
    expect(p.quotaLimited).toBe(false)
    expect(p.totals.emails).toBe(129 + 405 + 450 * 10)
    expect(p.totals.replies).toBeCloseTo(p.totals.emails * 0.03)
    expect(p.planCostOverPeriod).toBeCloseTo((99 * 12 / 52) * 12)
  })

  it('zero rates give zero outcomes, not NaN', () => {
    const p = project({ ...DEFAULT_INPUTS, replyRatePct: 0 })
    expect(p.totals.replies).toBe(0)
    expect(p.totals.revenue).toBe(0)
    expect(p.paybackWeek).toBeNull()
  })

  it('finds the payback week when revenue overtakes the plan cost', () => {
    const p = project({ ...DEFAULT_INPUTS, dealValue: 20_000 })
    expect(p.paybackWeek).not.toBeNull()
    const w = p.paybackWeek!
    expect(p.points[w - 1].revenue).toBeGreaterThanOrEqual((99 * 12 / 52) * w)
  })

  it('clamps out-of-range and junk input', () => {
    const c = clampInputs({ ...DEFAULT_INPUTS, mailboxes: 0, sendsPerMailboxPerDay: 99, replyRatePct: NaN, weeks: 2.6 })
    expect(c.mailboxes).toBe(1)
    expect(c.sendsPerMailboxPerDay).toBe(30)
    expect(c.replyRatePct).toBe(0)
    expect(c.weeks).toBe(4)
  })

  it('formats honestly', () => {
    expect(approx(0)).toBe('0')
    expect(approx(0.4)).toBe('under 1')
    expect(approx(4.6)).toBe('about 5')
    expect(approx(1249.6)).toBe('about 1,250')
    expect(usd(12345.4)).toBe('$12,345')
  })
})
