import { chromium } from 'playwright'
const url = process.env.URL ?? 'http://localhost:4173/'
const out = `${process.cwd()}/shots/`
const errors = []
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG' })
const page = await ctx.newPage()
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })
await page.goto(url, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: 'التالي', exact: true }).click()
const inputs = page.locator('input.input')
await inputs.nth(0).fill('24'); await inputs.nth(1).fill('175'); await inputs.nth(2).fill('78')
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.getByRole('button', { name: 'متوسط', exact: true }).click()
await page.getByRole('button', { name: 'زيادة عضل', exact: true }).click()
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.getByRole('button', { name: 'جيم تجاري', exact: true }).click()
for (const eq of ['بار', 'دمبل', 'كابل', 'أجهزة', 'وزن الجسم']) await page.getByRole('button', { name: eq, exact: true }).click()
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.getByRole('button', { name: '4', exact: true }).click()
await page.getByRole('button', { name: '60', exact: true }).click()
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.getByRole('button', { name: 'احفظ الملف', exact: true }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: 'ابنِ برنامجي', exact: true }).click()
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'الجسم', exact: true }).click()
const t0 = Date.now()
await page.waitForSelector('.body3d canvas', { timeout: 30000 })
await page.waitForFunction(() => !document.querySelector('.anatomy-loading'), { timeout: 60000 })
const loadMs = Date.now() - t0
await page.waitForTimeout(700)
await page.screenshot({ path: `${out}31-anatomy-3d-ar.png` })

await page.getByRole('button', { name: 'العضلة الصدرية الكبرى', exact: true }).first().click()
await page.waitForTimeout(700)
await page.screenshot({ path: `${out}32-anatomy-3d-highlight-ar.png` })

const box = await page.locator('.body3d canvas').boundingBox()
if (box) {
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 110, cy - 20, { steps: 12 })
  await page.mouse.up()
  await page.waitForTimeout(600)
}
await page.screenshot({ path: `${out}33-anatomy-3d-rotated-ar.png` })

await page.getByRole('button', { name: 'خريطة', exact: true }).click()
await page.waitForTimeout(500)
await page.screenshot({ path: `${out}34-anatomy-map-mode-ar.png` })

await page.getByRole('button', { name: 'إغلاق', exact: true }).first().click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'Body', exact: true }).click()
await page.waitForTimeout(1200)
await page.screenshot({ path: `${out}35-anatomy-3d-en.png` })

console.log(JSON.stringify({ loadMs, errors }, null, 2))
await browser.close()
