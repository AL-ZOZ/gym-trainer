import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const pg = await (await b.newContext({ viewport: { width: 390, height: 780 } })).newPage()
await pg.goto('http://127.0.0.1:5173/lab.html?tap=1', { waitUntil: 'networkidle' })
await pg.waitForTimeout(2500)
const box = await pg.locator('.lab-slot').boundingBox()
console.log('box', JSON.stringify(box))
// fractions of the slot: x from centre, y from top
for (const [name, fx, fy] of [['chest',0.40,0.264],['abs',0.56,0.355],['quad',0.37,0.54],['shin',0.41,0.78],['upper arm',0.27,0.355],['forearm',0.21,0.46],['deltoid',0.28,0.19],['hip/glute side',0.31,0.45]]) {
  await pg.mouse.click(box.x + box.width * fx, box.y + box.height * fy)
  await pg.waitForTimeout(400)
  console.log(name, '->', await pg.locator('#hit').textContent(), JSON.stringify(await pg.evaluate(() => window.__hits)))
}
await pg.screenshot({ path: '/tmp/za/tap.png' })
await b.close()
