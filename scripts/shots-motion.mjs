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

const shoot = async (query, file, waitMs, cardText, closeLabel, libLabel) => {
  await page.getByRole('button', { name: libLabel, exact: true }).click()
  await page.waitForTimeout(250)
  await page.locator('input.input').first().fill(query)
  await page.waitForTimeout(300)
  await page.locator('.ex-row').first().click()
  await page.waitForTimeout(waitMs)
  const card = page.locator('.card').filter({ hasText: cardText }).first()
  await card.scrollIntoViewIfNeeded()
  await card.screenshot({ path: `${out}${file}` })
  const text = (await card.textContent())?.replace(/\s+/g, ' ').slice(0, 140)
  await page.getByRole('button', { name: closeLabel, exact: true }).click()
  await page.waitForTimeout(350)
  return text
}

const squatA = await shoot('سكوات', '50-motion-squat-a.png', 300, 'الحركة', 'إغلاق', 'التمارين')
const squatB = await shoot('سكوات', '51-motion-squat-b.png', 1900, 'الحركة', 'إغلاق', 'التمارين')
const bench = await shoot('بنش', '52-motion-bench.png', 900, 'الحركة', 'إغلاق', 'التمارين')
const plank = await shoot('بلانك', '53-motion-plank.png', 900, 'الحركة', 'إغلاق', 'التمارين')
const curl = await shoot('باي', '54-motion-curl.png', 900, 'الحركة', 'إغلاق', 'التمارين')

await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(500)
const benchEn = await shoot('bench', '55-motion-bench-en.png', 900, 'Movement', 'Close', 'Exercises')

console.log(JSON.stringify({ squatA, squatB, bench, plank, curl, benchEn, errors }, null, 2))
await browser.close()
