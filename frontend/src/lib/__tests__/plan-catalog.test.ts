import * as fs from 'fs'
import * as path from 'path'
import { PLAN_PRICES, aggregateOffer, pricedPlans } from '../plan-catalog'

describe('plan catalog', () => {
  it('builds the JSON-LD AggregateOffer from the real plans (not the retired $49-$199 tiers)', () => {
    expect(aggregateOffer()).toEqual({
      '@type': 'AggregateOffer',
      lowPrice: '0',
      highPrice: '299',
      priceCurrency: 'USD',
      offerCount: 3,
    })
  })

  it('lists priced plans cheapest first and leaves the quoted Custom plan out', () => {
    expect(pricedPlans().map((p) => p.key)).toEqual(['free', 'pro', 'max'])
  })

  it('matches the backend PLAN_MATRIX monthly prices (drift guard)', () => {
    // backend/app/core/plans.py is the billing source of truth; marketing must not disagree.
    const plansPy = fs.readFileSync(
      path.resolve(__dirname, '../../../../backend/app/core/plans.py'),
      'utf8',
    )
    for (const key of ['free', 'pro', 'max'] as const) {
      const block = plansPy.match(new RegExp(`key="${key}"[\\s\\S]*?monthly_price_cents=([\\d_]+)`))
      expect(block).not.toBeNull()
      const cents = Number(block![1].replace(/_/g, ''))
      expect(PLAN_PRICES[key].monthly).toBe(cents / 100)
    }
  })
})
