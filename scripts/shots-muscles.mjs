import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const BACK = ['delt_post','traps','lats','rhomboids','triceps','forearm_ext','erector','glute_max','glute_med','hamstrings','gastroc','soleus']
const ids = process.argv.slice(2)
mkdirSync('/tmp/mus', { recursive: true })
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const pg = await (await b.newContext({ viewport: { width: 300, height: 480 }, deviceScaleFactor: 1.5 })).newPage()
for (const id of ids) {
  await pg.goto(`http://127.0.0.1:5173/lab.html?muscle=${id}&yaw=${BACK.includes(id) ? 'back' : 'front'}`, { waitUntil: 'networkidle' })
  await pg.waitForTimeout(1500)
  await pg.screenshot({ path: `/tmp/mus/${id}.png` })
  console.log(id)
}
await b.close()
