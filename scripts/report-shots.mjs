import { chromium } from 'playwright'
const url = process.env.PREVIEW
const browser = await chromium.launch()
const errors = []
for (const w of [320, 390, 1280]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 1200 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${w} pageerror ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${w} console ${m.text()}`) })
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  const count = await page.locator('iframe').count()
  const frameEl = page.locator('iframe').first()
  if (count > 0) {
    const box = await frameEl.boundingBox()
    console.log(w, 'iframe box', JSON.stringify(box))
    await frameEl.screenshot({ path: `/home/sandbox/gym-report/shots/card-${w}.png` })
  } else {
    await page.screenshot({ path: `/home/sandbox/gym-report/shots/card-${w}.png`, fullPage: true })
  }
  await ctx.close()
}
console.log(JSON.stringify({ errors }, null, 2))
await browser.close()
