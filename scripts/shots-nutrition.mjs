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

await page.getByRole('button', { name: 'ابدأ الجلسة', exact: true }).click()
await page.waitForTimeout(400)
const r = page.locator('.set-input[aria-label="عدة"]')
const w = page.locator('.set-input[aria-label="وزن"]')
for (const i of [0, 1]) {
  await r.nth(i).fill('10'); await w.nth(i).fill('60')
  await page.getByRole('button', { name: 'خلصت', exact: true }).nth(i).click()
  await page.waitForTimeout(120)
}
await page.getByRole('button', { name: 'أنهي الجلسة', exact: true }).click()
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'تمام', exact: true }).click()
await page.waitForTimeout(500)


const nut = page.locator('.card').filter({ hasText: 'التغذية' }).last()
await nut.scrollIntoViewIfNeeded()
await page.waitForTimeout(300)
await nut.screenshot({ path: `${out}45-nutrition-ar.png` })
const nutAr = (await nut.textContent())?.replace(/\s+/g, ' ').slice(0, 400)

await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(600)
const nutEn = page.locator('.card').filter({ hasText: 'Nutrition' }).last()
await nutEn.scrollIntoViewIfNeeded()
await page.waitForTimeout(300)
await nutEn.screenshot({ path: `${out}46-nutrition-en.png` })
const nutEnText = (await nutEn.textContent())?.replace(/\s+/g, ' ').slice(0, 400)

console.log(JSON.stringify({ nutAr, nutEnText, errors }, null, 2))
await browser.close()
