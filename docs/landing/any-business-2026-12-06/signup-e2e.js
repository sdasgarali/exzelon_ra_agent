// CR-003 F3: real browser signup per business type against a LOCAL prod-parity
// stack (never prod: it creates workspaces). Usage, from frontend/:
//   node ../docs/landing/any-business-2026-12-06/signup-e2e.js http://localhost:3100 rcm,custom
// Half the types are picked by clicking the radio, half arrive via ?type= deep link.
const { chromium } = require(process.cwd() + '/node_modules/playwright')
const BASE = process.argv[2] || 'http://localhost:3100'
const TYPES = (process.argv[3] || 'staffing,rcm,software_dev,ai_services,digital_marketing,custom').split(',')
const LABELS = {
  staffing: 'Staffing & recruiting',
  rcm: 'Healthcare billing & RCM',
  software_dev: 'Software development',
  ai_services: 'AI & automation services',
  digital_marketing: 'Marketing agency',
  custom: 'Something else',
}

;(async () => {
  const b = await chromium.launch()
  const stamp = Date.now().toString(36)
  for (const [i, type] of TYPES.entries()) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const p = await ctx.newPage()
    const viaLink = i % 2 === 1
    await p.goto(`${BASE}/signup${viaLink ? `?type=${type}` : ''}`, { waitUntil: 'networkidle' })
    const radio = p.getByRole('radio', { name: LABELS[type] })
    if (viaLink) {
      if (!(await radio.isChecked())) throw new Error(`${type}: ?type= did not pre-select`)
    } else {
      await radio.check()
    }
    if (type === 'custom') await p.getByLabel('Who do you sell to?').fill('dental clinics')
    await p.getByLabel('Full Name').fill(`E2E ${type}`)
    await p.getByLabel('Company Name').fill(`AnyBiz UI ${type} ${stamp}`)
    await p.getByLabel('Work Email').fill(`ui-${type}-${stamp}@anybiz-test.com`)
    await p.getByLabel('Password', { exact: true }).fill('SecurePass123!')
    await p.getByRole('checkbox').check()
    await p.getByRole('button', { name: 'Create Account' }).click()
    await p.getByText('Check your email').waitFor({ timeout: 15000 })
    console.log(`${type.padEnd(18)} ok (${viaLink ? '?type= link' : 'clicked'}) ui-${type}-${stamp}@anybiz-test.com`)
    await ctx.close()
  }
  await b.close()
})().catch((e) => {
  console.error('FAIL', e.message)
  process.exit(1)
})
