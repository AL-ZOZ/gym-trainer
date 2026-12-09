import { chromium } from 'playwright'
const url = process.env.URL ?? 'http://localhost:4173/'
const out = `${process.cwd()}/shots/`
const log = []
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG', isMobile: true, hasTouch: true })
const page = await ctx.newPage()
page.on('pageerror', (e) => log.push(`pageerror: ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error') log.push(`console: ${m.text()}`) })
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
await page.waitForTimeout(600)

const openEx = async (name) => {
  await page.getByRole('button', { name: 'التمارين', exact: true }).first().click()
  await page.waitForTimeout(500)
  await page.getByText(name, { exact: true }).first().click()
  await page.waitForTimeout(400)
  const card = page.locator('.card').filter({ hasText: 'العضلات المستهدفة على الجسم' }).first()
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(2200)
  return card
}
for (const [i, name] of ['ضغط البنش بالبار', 'القرفصاء بالبار (سكوات)', 'ثني الباي بالبار'].entries()) {
  const card = await openEx(name)
  await card.screenshot({ path: `${out}95-exbody-${i + 1}-ar.png` })
  await page.getByRole('button', { name: 'إغلاق', exact: true }).click()
  await page.waitForTimeout(500)
}
console.log(JSON.stringify(log))
await browser.close()
