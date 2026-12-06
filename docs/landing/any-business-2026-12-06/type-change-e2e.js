// CR-003: a new workspace admin switches business type from the dashboard card.
// LOCAL stack only. Usage, from frontend/:
//   node ../docs/landing/any-business-2026-12-06/type-change-e2e.js http://localhost:3100 <email> <out.png>
const { chromium } = require(process.cwd() + '/node_modules/playwright')
const [BASE, EMAIL, SHOT] = process.argv.slice(2)

;(async () => {
  const b = await chromium.launch()
  const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
  await p.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  // Login labels have no htmlFor (pre-existing), so target inputs by placeholder.
  await p.getByPlaceholder('you@example.com').fill(EMAIL)
  await p.getByPlaceholder('Enter password').fill('SecurePass123!')
  await p.getByRole('button', { name: /sign in|log in/i }).click()
  await p.waitForURL(/\/dashboard/, { timeout: 20000 })
  const heading = p.getByRole('heading', { name: /Your workspace is set up for/ })
  await heading.waitFor({ timeout: 20000 })
  console.log('card:', await heading.textContent())
  await p.getByRole('button', { name: 'Change business type' }).click()
  await p.getByRole('radio', { name: 'Marketing agency' }).check()
  await p.getByRole('button', { name: 'Save business type' }).click()
  const done = p.getByRole('heading', { name: /Business type changed to/ })
  await done.waitFor({ timeout: 15000 })
  console.log('after:', await done.textContent())
  if (SHOT) await p.locator('section[aria-labelledby="business-type-heading"]').screenshot({ path: SHOT })
  await b.close()
})().catch((e) => {
  console.error('FAIL', e.message)
  process.exit(1)
})
