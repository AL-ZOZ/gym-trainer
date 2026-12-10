// One frame per new movement pattern, for review. These exercises have no 3D
// mover, so the lab draws the schematic figure and there is no progress hook:
// let it play and grab two moments.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
const ids = ['pec-deck-fly','upright-row','straight-arm-pulldown','dead-hang','dead-bug','hollow-body-hold','ab-wheel-rollout','cable-woodchop','cable-glute-kickback','barbell-clean-and-press','dumbbell-thruster','burpee','turkish-get-up']
const base = process.env.URL ?? 'http://127.0.0.1:5173'
const out = `${process.cwd()}/shots/patterns/`
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()
const errs = []
page.on('pageerror', (e) => errs.push(e.message))
for (const id of ids) {
  await page.goto(`${base}/lab.html?id=${id}&only=figure`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.lab-card svg', { timeout: 15000 })
  await page.waitForTimeout(700)
  await page.locator('.lab-card').first().screenshot({ path: `${out}${id}-a.png` })
  await page.waitForTimeout(700)
  await page.locator('.lab-card').first().screenshot({ path: `${out}${id}-b.png` })
  console.log(id, 'ok')
}
console.log(errs.length ? errs.join('\n') : 'no page errors')
await browser.close()
