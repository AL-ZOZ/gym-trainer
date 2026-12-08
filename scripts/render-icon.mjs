import { chromium } from 'playwright'
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 })
const page = await ctx.newPage()
await page.goto('file:///home/sandbox/gym-trainer/public/icon.svg')
await page.waitForTimeout(400)
await page.screenshot({ path: '/home/sandbox/gym-report/src/photos/hero.png' })
await browser.close()
console.log('ok')
