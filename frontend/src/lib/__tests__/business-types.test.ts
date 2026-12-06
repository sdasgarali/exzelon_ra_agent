import * as fs from 'fs'
import * as path from 'path'
import {
  BUSINESS_TYPES,
  BUSINESS_TYPE_KEYS,
  SOURCE_LABELS,
  TARGET_CUSTOMERS_MAX,
  isBusinessTypeKey,
} from '../business-types'

const backend = (rel: string) =>
  fs.readFileSync(path.resolve(__dirname, '../../../../backend/app', rel), 'utf8')

describe('business types (drift guard vs backend)', () => {
  it('offers exactly the backend LOBType values', () => {
    const model = backend('db/models/line_of_business.py')
    const enumBlock = model.match(/class LOBType[\s\S]*?\n\n/)![0]
    const values = Array.from(enumBlock.matchAll(/=\s*"([a-z_]+)"/g)).map((m) => m[1])
    expect([...BUSINESS_TYPE_KEYS].sort()).toEqual(values.sort())
  })

  it('names only sources the backend enables for that type (job boards run for every type)', () => {
    const defaults = backend('core/lob_defaults.py')
    for (const bt of BUSINESS_TYPES) {
      if (bt.key === 'custom' || bt.key === 'staffing') continue
      const block = defaults.match(new RegExp(`"${bt.key}": \\{\\s*"lead_source_config": \\{\\s*"enabled_sources": \\[([^\\]]*)\\]`))
      expect(block).not.toBeNull()
      const enabled = Array.from(block![1].matchAll(/"([a-z_]+)"/g)).map((m) => m[1])
      for (const src of bt.sources) {
        if (src === 'job_boards') continue
        expect(enabled).toContain(src)
      }
    }
  })

  it('custom runs only the news signal on top of job boards', () => {
    const custom = BUSINESS_TYPES.find((b) => b.key === 'custom')!
    expect(custom.sources.sort()).toEqual(['job_boards', 'news_signal'])
    const monitor = backend('services/intent_signal_monitor.py')
    const news = monitor.match(/"news_event": \{[\s\S]*?"lob_types": \[([^\]]*)\]/)![1]
    expect(news).toContain('"custom"')
  })

  it('keeps the target-customers limit in step with the API', () => {
    expect(backend('core/lob_defaults.py')).toContain(`TARGET_CUSTOMERS_MAX_LEN = ${TARGET_CUSTOMERS_MAX}`)
  })

  it('labels every source it uses', () => {
    for (const bt of BUSINESS_TYPES) for (const s of bt.sources) expect(SOURCE_LABELS[s]).toBeTruthy()
  })

  it('validates keys from URLs', () => {
    expect(isBusinessTypeKey('rcm')).toBe(true)
    expect(isBusinessTypeKey('RCM')).toBe(false)
    expect(isBusinessTypeKey('crypto')).toBe(false)
    expect(isBusinessTypeKey(undefined)).toBe(false)
  })
})
