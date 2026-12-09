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
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'التمارين', exact: true }).first().click()
await page.waitForTimeout(600)

const openExercise = async (name) => {
  await page.getByText(name, { exact: true }).first().click()
  await page.waitForTimeout(700)
}

await openExercise('ثني الباي بالبار')
const steps = page.locator('.card').filter({ hasText: 'طريقة التنفيذ' }).first()
await steps.scrollIntoViewIfNeeded()
await page.waitForTimeout(250)
await steps.screenshot({ path: `${out}80-copy-tempo-ar.png` })
const curlSteps = (await steps.textContent())?.replace(/\s+/g, ' ')
await page.getByRole('button', { name: 'إغلاق', exact: true }).click()
await page.waitForTimeout(600)

await openExercise('المشي الجانبي بالأستيك')
const bandSteps = page.locator('.card').filter({ hasText: 'طريقة التنفيذ' }).first()
await bandSteps.scrollIntoViewIfNeeded()
await page.waitForTimeout(250)
const bandMistakes = page.locator('.card').filter({ hasText: 'أخطاء شائعة' }).first()
await bandMistakes.scrollIntoViewIfNeeded()
await page.waitForTimeout(250)
await page.screenshot({ path: `${out}81-copy-band-ar.png` })
const bandText = (await page.locator('main.screen').textContent())?.replace(/\s+/g, ' ')

console.log(JSON.stringify({ curlSteps, bandText: bandText?.slice(0, 700), errors }, null, 2))
await browser.close()
