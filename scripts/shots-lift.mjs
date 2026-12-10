// Frames at three points of the rep for the ids passed on argv, plus throttled frame timing.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const ids = process.argv.slice(2)
const base = process.env.URL ?? 'http://127.0.0.1:5173'
const out = `${process.cwd()}/shots/six/`
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()
const cdp = await ctx.newCDPSession(page)
if (!process.env.NOTHROTTLE) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
for (const id of ids) {
  await page.goto(`${base}/lab.html?id=${id}&only=figure`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__moverReady === true, null, { timeout: 40000 })
  const ms = await page.evaluate(() => new Promise((res) => {
    const d = []; let last = performance.now(); let n = 0
    const tick = () => { const t = performance.now(); d.push(t - last); last = t; if (++n < 45) requestAnimationFrame(tick); else { d.sort((a,b)=>a-b); res({ median: d[Math.floor(d.length/2)], p90: d[Math.floor(d.length*0.9)] }) } }
    requestAnimationFrame(tick)
  }))
  for (const p of [0.2, 0.5, 0.85]) {
    await page.evaluate((v) => window.__moverDrawP(v), p)
    await page.waitForTimeout(120)
    await page.locator('.lab-card').first().screenshot({ path: `${out}${id}-${p}.png` })
  }
  console.log(`${id} frameMedian=${ms.median.toFixed(1)}ms p90=${ms.p90.toFixed(1)}ms`)
}
await browser.close()
