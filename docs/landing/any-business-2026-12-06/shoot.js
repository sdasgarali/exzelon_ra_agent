// Landing polish pass — after-measurement. Extends ../polish-baseline-2026-12-05/shoot.js.
// Run from frontend/:  mkdir -p out && node ../docs/landing/polish-after-2026-12-05/shoot.js [baseUrl]
// Writes screenshots to ./out/ and prints one JSON line per viewport:
// page height, horizontal overflow, H1 line count per sentence, every signup CTA's
// y position + label, fonts/requests, and (reduced-motion pass) hidden/animated nodes.
const { chromium } = require(process.env.PW_DIR || (process.cwd() + '/node_modules/playwright'))
const BASE = process.argv[2] || 'http://localhost:3100'
const VIEWPORTS = [
  ['w360', { width: 360, height: 780 }, true],
  ['w390', { width: 390, height: 844 }, true],
  ['w768', { width: 768, height: 1024 }, true],
  ['w1024', { width: 1024, height: 768 }, false],
  ['w1280', { width: 1280, height: 800 }, false],
  ['w1440', { width: 1440, height: 900 }, false],
]

async function measure(p, vpWidth) {
  return p.evaluate((vpWidth) => {
    const h1 = document.querySelector('h1')
    // H1 is one sentence now (CR-003): lines = rendered height / line-height.
    const lh = parseFloat(getComputedStyle(h1).lineHeight) || 1
    const lines = Math.round(h1.getBoundingClientRect().height / lh)
    const ctas = [...document.querySelectorAll('a[href^="/signup"]')]
      .filter((a) => { const r = a.getBoundingClientRect(); const cs = getComputedStyle(a); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !a.closest('[aria-hidden="true"]') })
      .map((a) => ({ cta: a.dataset.cta || '', y: Math.round(a.getBoundingClientRect().top + scrollY), label: a.textContent.trim(), fixed: !!a.closest('nav.fixed, .fixed') }))
    return {
      height: document.documentElement.scrollHeight,
      // vs the configured width: mobile emulation widens innerWidth to fit overflow.
      overflowX: document.documentElement.scrollWidth - vpWidth,
      h1Lines: lines,
      ctas,
      fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
    }
  }, vpWidth)
}

;(async () => {
  const b = await chromium.launch()
  for (const reduced of [false, true]) {
    for (const [name, vp, mobile] of VIEWPORTS) {
      if (reduced && !['w390', 'w1440'].includes(name)) continue
      const ctx = await b.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1, reducedMotion: reduced ? 'reduce' : 'no-preference' })
      const p = await ctx.newPage()
      const reqs = []
      p.on('response', (r) => reqs.push([r.url(), r.request().resourceType(), +(r.headers()['content-length'] || 0)]))
      await p.goto(BASE, { waitUntil: 'networkidle' })
      await p.waitForTimeout(1200)
      const tag = `${name}${reduced ? '-reduced' : ''}`
      await p.screenshot({ path: `${__dirname}/out/${tag}-fold.png` })
      let info
      if (reduced) {
        // Nothing may be hidden or moving with reduced motion: no opacity-0 content, no running animations.
        info = await measure(p, vp.width)
        info.reduced = await p.evaluate(() => ({
          runningAnimations: document.getAnimations().filter((a) => a.playState === 'running').length,
          hiddenText: [...document.querySelectorAll('main h1, main h2, main h3, main p, main li')].filter((el) => parseFloat(getComputedStyle(el).opacity) === 0).length,
        }))
      } else {
        const h = await p.evaluate(() => document.documentElement.scrollHeight)
        for (let y = 0; y < h; y += 500) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(110) }
        await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(600)
        info = await measure(p, vp.width)
      }
      await p.screenshot({ path: `${__dirname}/out/${tag}-full.png`, fullPage: true })
      const bytes = {}; for (const [, t, s] of reqs) bytes[t] = (bytes[t] || 0) + s
      info.requests = reqs.length
      info.bytesByType = bytes
      info.interRequested = reqs.some(([u]) => /inter/i.test(u) && /woff2/.test(u))
      info.fontFiles = reqs.filter(([u]) => /\.woff2/.test(u)).map(([u]) => u.split('/').pop())
      console.log(tag, JSON.stringify(info))
      await ctx.close()
    }
  }
  await b.close()
})()
