import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const pg = await (await b.newContext({ viewport: { width: 640, height: 960 } })).newPage()
pg.on('console', (m) => { if (m.type() === 'error') console.log('console error', m.text().slice(0, 200)) })
await pg.goto('http://127.0.0.1:5173/lab.html?id=barbell-bench-press&only=figure&mt=1.5&hideClay=1', { waitUntil: 'networkidle' })
await pg.waitForTimeout(3000)
await pg.screenshot({ path: '/tmp/hum/nocl.png' })
await b.close()
