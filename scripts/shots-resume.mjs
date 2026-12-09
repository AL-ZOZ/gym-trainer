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
const rows = page.locator('.set-row')
for (const i of [0, 1]) {
  await r.nth(i).fill('10'); await w.nth(i).fill('60')
  await rows.nth(i).locator('button').click()
  await page.waitForTimeout(150)
}
await page.waitForTimeout(700)
const beforeValues = await page.locator('.set-input').evaluateAll((els) => els.slice(0, 4).map((e) => e.value))
const beforeCounter = (await page.locator('main').first().textContent())?.replace(/\s+/g, ' ').match(/خلصت[^.]{0,24}/)?.[0]

// close the app the way a phone would: reload from scratch
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(700)

const resume = page.locator('.card').filter({ hasText: 'جلسة مفتوحة' }).last()
const resumeVisible = await resume.count()
if (resumeVisible > 0) {
  await resume.scrollIntoViewIfNeeded()
  await page.waitForTimeout(200)
  await resume.screenshot({ path: `${out}47-resume-card-ar.png` })
}
const resumeText = (await resume.textContent())?.replace(/\s+/g, ' ').slice(0, 200)

await page.getByRole('button', { name: 'كمّل الجلسة', exact: true }).click()
await page.waitForTimeout(600)
const allValues = await page.locator('.set-input').evaluateAll((els) => els.map((e) => e.value))
const sessionText = (await page.locator('main').first().textContent())?.replace(/\s+/g, ' ').slice(0, 260)
const restored = await page.locator('.set-input[aria-label="عدة"]').nth(0).inputValue()
const restoredWeight = await page.locator('.set-input[aria-label="وزن"]').nth(0).inputValue()
await page.screenshot({ path: `${out}48-resume-session-ar.png` })

console.log(JSON.stringify({ resumeVisible, resumeText, beforeValues, beforeCounter, restored, restoredWeight, allValues, sessionText, errors }, null, 2))
await browser.close()
