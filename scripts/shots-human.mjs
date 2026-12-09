import { chromium } from 'playwright'
const OUT = '/tmp/hum'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const ctx = await b.newContext({ viewport: { width: 640, height: 960 } })
const pg = await ctx.newPage()
pg.on('pageerror', (e) => console.log('pageerror:', String(e).slice(0, 200)))
for (const [id, name] of [['barbell-bench-press', 'g-bench'], ['barbell-row', 'g-row'], ['back-squat', 'g-squat']]) {
  await pg.goto(`http://127.0.0.1:5173/lab.html?id=${id}&only=figure`, { waitUntil: 'networkidle' })
  await pg.waitForTimeout(4200)
  await pg.screenshot({ path: `${OUT}/${name}.png` })
  await pg.waitForTimeout(1700)
  await pg.screenshot({ path: `${OUT}/${name}b.png` })
}
const phone = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const pp = await phone.newPage()
await pp.goto('http://127.0.0.1:5173/lab.html?id=back-squat&only=figure', { waitUntil: 'networkidle' })
await pp.waitForTimeout(4200)
await pp.screenshot({ path: `${OUT}/g-phone.png` })
await b.close()
console.log('done')
