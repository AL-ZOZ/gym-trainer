import { chromium } from 'playwright'

const url = process.env.URL ?? 'http://localhost:4173/'
const out = new URL('../shots/', import.meta.url).pathname
const errors = []

const browser = await chromium.launch()
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'ar-EG',
})
const page = await ctx.newPage()
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`)
})

const shot = async (name, fullPage = false) => {
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${out}${name}.png`, fullPage })
  console.log('shot', name)
}

await page.goto(url, { waitUntil: 'networkidle' })
await shot('01-onboarding-ar')

await page.getByRole('button', { name: 'التالي', exact: true }).click()
await shot('01b-onboarding-errors-ar')

const inputs = page.locator('input.input')
await inputs.nth(0).fill('24')
await inputs.nth(1).fill('175')
await inputs.nth(2).fill('78')
await page.getByRole('button', { name: 'التالي', exact: true }).click()

await page.getByRole('button', { name: 'متوسط', exact: true }).click()
await page.getByRole('button', { name: 'زيادة عضل', exact: true }).click()
await page.getByRole('button', { name: 'التالي', exact: true }).click()

await page.getByRole('button', { name: 'جيم تجاري', exact: true }).click()
for (const eq of ['بار', 'دمبل', 'كابل', 'أجهزة', 'وزن الجسم']) {
  await page.getByRole('button', { name: eq, exact: true }).click()
}
await page.getByRole('button', { name: 'التالي', exact: true }).click()

await page.getByRole('button', { name: '4', exact: true }).click()
await page.getByRole('button', { name: '60', exact: true }).click()
await page.locator('textarea.input').first().fill('إصابة قديمة في الركبة اليمنى، وأتجنب القفز.')
await shot('02-onboarding-schedule-ar')
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await shot('03-onboarding-review-ar')
await page.getByRole('button', { name: 'احفظ الملف', exact: true }).click()

await shot('04-dashboard-ar')
await page.reload({ waitUntil: 'networkidle' })
const persisted = await page.getByText('زيادة عضل').count()
await shot('05-dashboard-reload-ar')

await page.getByRole('button', { name: 'التمارين', exact: true }).click()
await shot('06-library-ar')
await page.locator('.ex-row').first().click()
await shot('07-exercise-ar', true)
await page.getByRole('button', { name: 'إغلاق', exact: true }).click()

await page.getByRole('button', { name: 'ملفي', exact: true }).click()
await shot('08-profile-ar')
await page.getByRole('button', { name: 'English', exact: true }).click()
await page.getByRole('button', { name: 'Home', exact: true }).click()
await shot('09-dashboard-en')

await page.getByRole('button', { name: 'Exercises', exact: true }).click()
await shot('10-library-en')
await page.locator('.ex-row').first().click()
await shot('11-exercise-en', true)
await page.getByRole('button', { name: 'Close', exact: true }).click()
await page.getByRole('button', { name: 'Profile', exact: true }).click()
await shot('12-profile-en')

const dir = await page.evaluate(() => document.documentElement.dir)
console.log(JSON.stringify({ persistedGoal: persisted > 0, dir, errors }, null, 2))
await browser.close()
