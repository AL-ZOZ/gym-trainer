import { chromium } from 'playwright'

const url = process.env.URL ?? 'http://localhost:4173/'
const out = new URL('../shots/', import.meta.url).pathname
const browser = await chromium.launch()
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 4,
  locale: 'ar-EG',
})
const page = await ctx.newPage()
await page.goto(url, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: 'التالي', exact: true }).click()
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
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.getByRole('button', { name: 'احفظ الملف', exact: true }).click()
await page.getByRole('button', { name: 'ملفي', exact: true }).click()
await page.getByRole('button', { name: 'English', exact: true }).click()
await page.getByRole('button', { name: 'Home', exact: true }).click()
await page.waitForTimeout(600)

const btn = page.locator('.lang-btn')
const info = await btn.evaluate((el) => {
  const cs = getComputedStyle(el)
  return {
    textContent: el.textContent,
    innerText: el.innerText,
    codes: [...el.textContent].map((c) => c.codePointAt(0).toString(16)),
    fontFamily: cs.fontFamily,
    fontSize: cs.fontSize,
    letterSpacing: cs.letterSpacing,
    width: el.getBoundingClientRect().width,
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }
})
const fonts = await page.evaluate(async () => {
  await document.fonts.ready
  return {
    cairoArabic: document.fonts.check('16px Cairo', 'عربي'),
    loaded: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status} ${f.unicodeRange.slice(0, 24)}`),
  }
})
await btn.screenshot({ path: `${out}pill-en.png` })
console.log(JSON.stringify({ info, fonts }, null, 2))
await browser.close()
