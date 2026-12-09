import { chromium } from 'playwright'
const OUT = '/tmp/hum'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const ctx = await b.newContext({ viewport: { width: 640, height: 960 } })
const pg = await ctx.newPage()
for (const [id, name] of [['barbell-bench-press', 'ok-bench'], ['barbell-row', 'ok-row'], ['back-squat', 'ok-squat']]) {
  await pg.goto(`http://127.0.0.1:5173/lab.html?id=${id}&only=figure`, { waitUntil: 'networkidle' })
  await pg.waitForTimeout(4000)
  await pg.screenshot({ path: `${OUT}/${name}.png` })
  await pg.waitForTimeout(1500)
  await pg.screenshot({ path: `${OUT}/${name}2.png` })
}
const ph = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage()
await ph.goto('http://127.0.0.1:5173/lab.html?id=barbell-bench-press&only=figure', { waitUntil: 'networkidle' })
await ph.waitForTimeout(4000)
await ph.screenshot({ path: `${OUT}/ok-phone.png` })
await b.close()
console.log('done')
