import { chromium } from 'playwright'
const ids = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } })
const page = await ctx.newPage()
const cdp = await ctx.newCDPSession(page)
for (const id of ids) {
  await page.goto(`http://127.0.0.1:5173/lab.html?id=${id}&only=figure`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__moverReady === true, null, { timeout: 40000 })
  await page.evaluate(() => window.__moverDrawP(0.5))
  await page.waitForTimeout(3000)
  for (const rate of [1, 4]) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate })
    const ms = await page.evaluate(() => new Promise((res) => {
      const d = []; let last = performance.now(); let n = 0
      const tick = () => { const t = performance.now(); d.push(t - last); last = t; if (++n < 45) requestAnimationFrame(tick); else { d.sort((a,b)=>a-b); res({ median: d[Math.floor(d.length/2)], p90: d[Math.floor(d.length*0.9)] }) } }
      requestAnimationFrame(tick)
    }))
    console.log(`${id} cpu${rate}x median=${ms.median.toFixed(1)}ms p90=${ms.p90.toFixed(1)}ms fps=${(1000/ms.median).toFixed(1)}`)
  }
}
await browser.close()
