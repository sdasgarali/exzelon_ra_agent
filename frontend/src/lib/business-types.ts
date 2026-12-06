/**
 * The business types a visitor can pick (CR-003). One table for the signup picker
 * and the landing page, so both say the same thing.
 *
 * Source of truth is the backend: `LOBType` (db/models/line_of_business.py) and
 * `LOB_DEFAULT_CONFIGS` / `LOB_TYPE_META` (core/lob_defaults.py). The drift test in
 * lib/__tests__/business-types.test.ts fails if a key or a named source stops
 * matching.
 *
 * Truth rule for `sources`: name only sources that have produced leads on prod
 * (verified 2026-12-06). Not named, although configured: hiring signal (0 leads so
 * far), PageSpeed / Google Business / Crunchbase / BuiltWith (no API key on prod).
 * `job_boards` applies to every type: the daily lead run sources job postings for
 * every workspace, whatever it sells.
 */

export type BusinessTypeKey =
  | 'staffing'
  | 'rcm'
  | 'software_dev'
  | 'ai_services'
  | 'digital_marketing'
  | 'custom'

/** A live lead source, keyed by the backend adapter name ("job_boards" = JSearch/TheirStack). */
export type SourceKey = 'job_boards' | 'npi_registry' | 'github_org' | 'news_signal'

export interface BusinessType {
  key: BusinessTypeKey
  /** Picker / card title. */
  label: string
  /** "Start free as a …" */
  asA: string
  /** One line: the moment a prospect needs this seller. */
  signal: string
  /** Who it emails (from the type's icp_config.target_titles). */
  reaches: string
  sources: SourceKey[]
}

export const SOURCE_LABELS: Record<SourceKey, string> = {
  job_boards: 'Companies hiring right now (job boards)',
  npi_registry: 'New provider registrations (NPI Registry)',
  github_org: 'Active engineering teams (GitHub)',
  news_signal: 'Trigger events in the news',
}

export const BUSINESS_TYPES: BusinessType[] = [
  {
    key: 'staffing',
    label: 'Staffing & recruiting',
    asA: 'staffing firm',
    signal: 'An employer posts a role in your industries.',
    reaches: 'HR, talent acquisition and operations managers',
    sources: ['job_boards'],
  },
  {
    key: 'rcm',
    label: 'Healthcare billing & RCM',
    asA: 'billing company',
    signal: 'A practice registers, opens a new office or is acquired.',
    reaches: 'Practice managers, billing managers and CFOs',
    sources: ['npi_registry', 'news_signal', 'job_boards'],
  },
  {
    key: 'software_dev',
    label: 'Software development',
    asA: 'dev shop',
    signal: 'A company raises a round, modernises a legacy system or grows its engineering team.',
    reaches: 'CTOs, VPs of engineering and heads of product',
    sources: ['github_org', 'news_signal', 'job_boards'],
  },
  {
    key: 'ai_services',
    label: 'AI & automation services',
    asA: 'AI services firm',
    signal: 'A company announces an AI or automation initiative.',
    reaches: 'CTOs, heads of AI and VPs of data science',
    sources: ['news_signal', 'github_org', 'job_boards'],
  },
  {
    key: 'digital_marketing',
    label: 'Marketing agency',
    asA: 'marketing agency',
    signal: 'A business rebrands, launches a new site or expands its presence.',
    reaches: 'Owners, CEOs and marketing directors',
    sources: ['news_signal', 'job_boards'],
  },
  {
    key: 'custom',
    label: 'Something else',
    asA: 'B2B business',
    signal: 'Your kind of customer expands, opens a location, raises funding or changes leadership.',
    reaches: 'The decision-makers at the companies you sell to',
    sources: ['news_signal', 'job_boards'],
  },
]

export const BUSINESS_TYPE_KEYS = BUSINESS_TYPES.map((b) => b.key)

export function isBusinessTypeKey(value: unknown): value is BusinessTypeKey {
  return typeof value === 'string' && (BUSINESS_TYPE_KEYS as string[]).includes(value)
}

export function businessType(key: BusinessTypeKey): BusinessType {
  return BUSINESS_TYPES.find((b) => b.key === key)!
}

/** Mirrors backend TARGET_CUSTOMERS_MAX_LEN and the 3-character minimum. */
export const TARGET_CUSTOMERS_MIN = 3
export const TARGET_CUSTOMERS_MAX = 200
