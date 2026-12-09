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
await page.waitForTimeout(500)

const card = page.locator('.card').filter({ hasText: 'خطة النهارده' }).first()
await card.scrollIntoViewIfNeeded()
await card.screenshot({ path: `${out}73-plan-names-ar.png` })
const planNames = await card.locator('.plan-name').allTextContents()

// the library lists the whole dictionary, so a typo shows up in bulk
const libTab = page.getByRole('button', { name: /التمارين|المكتبة/ }).first()
let libNames = []
if ((await libTab.count()) > 0) {
  await libTab.click()
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${out}74-library-names-ar.png` })
  libNames = await page.locator('.ex-name, .plan-name, .lib-name').allTextContents()
}

console.log(JSON.stringify({ planNames, libCount: libNames.length, libNames: libNames.slice(0, 60), errors }, null, 2))
await browser.close()
