// node scripts/video-frames.mjs <id> <from> <to>  -> /tmp/vid/f%03d.png (96 frames per 4 s cycle, 24 fps)
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const [id, from, to] = [process.argv[2], +process.argv[3], +process.argv[4]]
mkdirSync('/tmp/vid', { recursive: true })
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] })
const page = await (await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 })).newPage()
await page.goto(`http://127.0.0.1:5173/lab.html?id=${id}`, { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__moverReady === true, null, { timeout: 20000 })
for (let n = from; n < to; n++) {
  await page.evaluate((t) => window.__moverDraw(t), (n / 96) * 4)
  await page.screenshot({ path: `/tmp/vid/f${String(n).padStart(3, '0')}.png` })
}
await browser.close()
console.log('done', from, to)
