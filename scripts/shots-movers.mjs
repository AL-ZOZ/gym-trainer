import { chromium } from 'playwright'
const OUT = '/tmp/mv'
const ids = process.argv.slice(2)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const pg = await ctx.newPage()
pg.on('pageerror', (e) => console.log('pageerror:', String(e).slice(0, 160)))
for (const id of ids) {
  await pg.goto(`http://127.0.0.1:5173/lab.html?id=${id}&only=figure`, { waitUntil: 'networkidle' })
  await pg.waitForTimeout(4000)
  for (let k = 0; k < 6; k++) {
    await pg.screenshot({ path: `${OUT}/${id}-${k}.png` })
    await pg.waitForTimeout(450)
  }
}
await b.close()
console.log('done')
