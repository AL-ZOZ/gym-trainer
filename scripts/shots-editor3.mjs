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
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'ابنِ برنامجي', exact: true }).click()
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'عدّل النهارده', exact: true }).click()
await page.waitForTimeout(400)

const row = page.locator('.editor .plan-item').nth(0)
const stepperText = async () =>
  (await row.locator('.stepper').nth(2).locator('strong').textContent())?.trim()

const restBefore = await stepperText()
await row.getByRole('button', { name: 'زوّد الراحة', exact: true }).click()
await page.waitForTimeout(250)
const restAfter = await stepperText()
await row.getByRole('button', { name: 'زوّد الراحة', exact: true }).click()
await page.waitForTimeout(250)
const restAfter2 = await stepperText()
await page.screenshot({ path: `${out}67-editor-rest-ar.png` })

// the dashboard card has to show the rest he just set
await page.getByRole('button', { name: 'إغلاق', exact: true }).click()
await page.waitForTimeout(400)
const cardRest = (await page
  .locator('.card').filter({ hasText: 'خطة النهارده' }).locator('.plan-rest').first().textContent())?.trim()

await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'Edit today', exact: true }).click()
await page.waitForTimeout(400)
const enRow = page.locator('.editor .plan-item').nth(0)
const enRest = (await enRow.locator('.stepper').nth(2).locator('strong').textContent())?.trim()
await page.screenshot({ path: `${out}68-editor-rest-en.png` })

console.log(JSON.stringify({ restBefore, restAfter, restAfter2, cardRest, enRest, errors }, null, 2))
await browser.close()
