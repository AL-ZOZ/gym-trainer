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

const names = async () =>
  (await page.locator('.editor .plan-item .plan-name').allTextContents()).map((s) => s.trim())
const doseOf = async (i) =>
  (await page.locator('.editor .plan-item .plan-dose').nth(i).textContent())?.trim()

const before = await names()
// move the third exercise up one place
await page.locator('.editor .plan-item').nth(2).getByRole('button', { name: 'اطلع بيه', exact: true }).click()
await page.waitForTimeout(250)
const afterMove = await names()
// widen the rep range on the first exercise
const doseBefore = await doseOf(0)
await page.locator('.editor .plan-item').nth(0).getByRole('button', { name: 'زوّد التكرار', exact: true }).click()
await page.waitForTimeout(250)
const doseAfter = await doseOf(0)
await page.screenshot({ path: `${out}65-editor-order-ar.png` })

// the plan card behind it must show the same order
await page.getByRole('button', { name: 'إغلاق', exact: true }).click()
await page.waitForTimeout(400)
const cardOrder = (await page
  .locator('.card').filter({ hasText: 'خطة النهارده' }).locator('.plan-name').allTextContents()).map((s) => s.trim())

await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'Edit today', exact: true }).click()
await page.waitForTimeout(400)
await page.screenshot({ path: `${out}66-editor-order-en.png` })
const enLabels = await page.locator('.editor .plan-item').nth(0).getByRole('button').allTextContents()

console.log(JSON.stringify({ before, afterMove, doseBefore, doseAfter, cardOrder, enLabels, errors }, null, 2))
await browser.close()
