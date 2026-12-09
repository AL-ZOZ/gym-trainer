import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const pg = await (await b.newContext({ viewport: { width: 480, height: 720 } })).newPage()
pg.on('pageerror', (e) => console.log('pageerror:', String(e).slice(0, 400)))
await pg.goto('http://127.0.0.1:5173/lab.html?id=barbell-bench-press&only=figure&figure=human', { waitUntil: 'networkidle' })
await pg.waitForTimeout(3000)
for (let i = 0; i < 5; i++) {
  const buf = await pg.screenshot()
  console.log(i, createHash('md5').update(buf).digest('hex').slice(0, 8))
  await pg.waitForTimeout(1200)
}
await b.close()
