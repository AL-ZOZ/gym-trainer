// Frames of the figure at chosen moments of a rep, for review.
//   node scripts/shots-figure.mjs [id ...]
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const ids = process.argv.slice(2)
const list = ids.length ? ids : ['barbell-bench-press', 'barbell-row', 'back-squat']
const base = process.env.URL ?? 'http://127.0.0.1:5173'
const out = `${process.cwd()}/shots/`
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
})
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`)
})

for (const id of list) {
  await page.goto(`${base}/lab.html?id=${id}&only=figure`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__moverReady === true, null, { timeout: 20000 })
  const card = page.locator('.lab-card').first()
  for (const p of [0, 0.5, 1]) {
    await page.evaluate((v) => window.__moverDrawP(v), p)
    await page.waitForTimeout(120)
    await card.screenshot({ path: `${out}fig-${id}-p${String(p).replace('.', '_')}.png` })
  }
  console.log(`${id} ok`)
}

console.log(errors.length ? errors.join('\n') : 'no page errors')
await browser.close()
