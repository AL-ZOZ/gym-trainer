// Six 3D lifts: one frame each at mid-rep, plus frame timing on a throttled CPU.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const ids = ['barbell-bench-press','barbell-row','back-squat','overhead-barbell-press','conventional-deadlift','barbell-curl']
const base = process.env.URL ?? 'http://127.0.0.1:5173'
const out = `${process.cwd()}/shots/six/`
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()
const cdp = await ctx.newCDPSession(page)
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
for (const id of ids) {
  const t0 = Date.now()
  await page.goto(`${base}/lab.html?id=${id}&only=figure`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__moverReady === true, null, { timeout: 40000 })
  const ready = Date.now() - t0
  await page.evaluate(() => window.__moverDrawP(0.5))
  const ms = await page.evaluate(() => new Promise((res) => {
    const d = []; let last = performance.now(); let n = 0
    const tick = () => { const t = performance.now(); d.push(t - last); last = t; if (++n < 60) requestAnimationFrame(tick); else { d.sort((a,b)=>a-b); res({ median: d[Math.floor(d.length/2)], p90: d[Math.floor(d.length*0.9)], n: d.length }) } }
    requestAnimationFrame(tick)
  }))
  await page.locator('.lab-card').first().screenshot({ path: `${out}${id}.png` })
  console.log(`${id} ready=${ready}ms frameMedian=${ms.median.toFixed(1)}ms p90=${ms.p90.toFixed(1)}ms`)
}
await browser.close()
