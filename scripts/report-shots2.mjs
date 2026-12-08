import { chromium } from 'playwright'
const url = process.env.PREVIEW
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(2500)
const frames = page.frames().map((f) => f.url())
console.log(JSON.stringify(frames, null, 1))
const inner = page.frames().find((f) => f !== page.mainFrame())
if (inner) {
  const p2 = await ctx.newPage()
  for (const w of [320, 390, 1280]) {
    await p2.setViewportSize({ width: w, height: 900 })
    await p2.goto(inner.url(), { waitUntil: 'networkidle' })
    await p2.waitForTimeout(1200)
    await p2.screenshot({ path: `/home/sandbox/gym-report/shots/direct-${w}.png`, fullPage: true })
  }
  console.log('direct shots done')
}
await browser.close()
