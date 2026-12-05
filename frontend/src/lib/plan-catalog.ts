/**
 * Public plan prices — the single source for every marketing surface that states a
 * price (pricing cards, structured data, hero microcopy).
 *
 * Mirrors `backend/app/core/plans.py` (PLAN_MATRIX: free $0, pro $99, max $299, custom
 * quoted). Kept in a plain module, not a 'use client' component, so server components
 * (e.g. the marketing layout's JSON-LD) can read the numbers too. Before this module the
 * JSON-LD still advertised three retired tiers at $49–$199.
 */
export type PlanKey = 'free' | 'pro' | 'max' | 'custom'

export interface PlanPrice {
  name: string
  /** USD per month, billed monthly. null = quoted. */
  monthly: number | null
  /** USD per month, billed annually. null = quoted. */
  annual: number | null
}

export const PLAN_PRICES: Record<PlanKey, PlanPrice> = {
  free: { name: 'Free', monthly: 0, annual: 0 },
  pro: { name: 'Pro', monthly: 99, annual: 79 },
  max: { name: 'Max', monthly: 299, annual: 239 },
  custom: { name: 'Custom', monthly: null, annual: null },
}

/** Plans with a published monthly price, cheapest first. */
export function pricedPlans(): Array<PlanPrice & { key: PlanKey; monthly: number }> {
  return (Object.keys(PLAN_PRICES) as PlanKey[])
    .map((key) => ({ key, ...PLAN_PRICES[key] }))
    .filter((p): p is PlanPrice & { key: PlanKey; monthly: number } => p.monthly !== null)
    .sort((a, b) => a.monthly - b.monthly)
}

/** schema.org AggregateOffer for the SoftwareApplication JSON-LD. */
export function aggregateOffer() {
  const priced = pricedPlans()
  return {
    '@type': 'AggregateOffer',
    lowPrice: String(priced[0].monthly),
    highPrice: String(priced[priced.length - 1].monthly),
    priceCurrency: 'USD',
    offerCount: priced.length,
  }
}
