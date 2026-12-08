import { chromium } from 'playwright'
const url = process.env.URL ?? 'http://localhost:4173/'
const out = new URL('./shots/', `file://${process.cwd()}/`).pathname
const errors = []
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: 'ar-EG' })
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
await page.waitForTimeout(500)
const rules = await page.evaluate(() => {
  let hits = 0
  for (const sheet of document.styleSheets) {
    let list
    try { list = sheet.cssRules } catch { continue }
    for (const r of list) if (r.cssText && r.cssText.includes('spin-button')) hits++
  }
  return hits
})
const w3 = page.locator('.set-input[aria-label="وزن"]').nth(2)
await w3.hover()
await page.waitForTimeout(300)
const row = page.locator('.set-row').nth(2)
await row.screenshot({ path: '/tmp/row3-hover.png' })
await page.screenshot({ path: `${out}22-session-ar.png` })
console.log(JSON.stringify({ spinRulesInServedCss: rules, errors }, null, 2))
await browser.close()
