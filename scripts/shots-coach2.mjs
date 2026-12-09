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
for (const i of [0, 1]) {
  await r.nth(i).fill('10'); await w.nth(i).fill('60')
  await page.getByRole('button', { name: 'خلصت', exact: true }).nth(i).click()
  await page.waitForTimeout(120)
}
await page.getByRole('button', { name: 'أنهي الجلسة', exact: true }).click()
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'تمام', exact: true }).click()
await page.waitForTimeout(500)

const card = page.locator('.card').filter({ hasText: 'المدرب' }).last()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(200)
await card.screenshot({ path: `${out}36-coach-ar.png` })


const ask = async (card, q, label = 'اسأل') => {
  await card.locator('input.input').fill(q)
  await page.getByRole('button', { name: label, exact: true }).click()
  await page.waitForTimeout(400)
}

await ask(card, 'إيه تمارين الصدر عندي؟')
await card.screenshot({ path: `${out}40-coach-bodypart-ar.png` })
const bodyAr = (await card.textContent())?.replace(/\s+/g, ' ').slice(0, 400)

await page.getByRole('button', { name: 'كتفي بيوجعني، أعمل إيه؟', exact: true }).click()
await page.waitForTimeout(400)
await card.screenshot({ path: `${out}41-coach-pain-ar.png` })
const painAr = (await card.textContent())?.replace(/\s+/g, ' ').slice(0, 400)

await ask(card, 'تمارين بطن')
await card.screenshot({ path: `${out}42-coach-library-ar.png` })
const libAr = (await card.textContent())?.replace(/\s+/g, ' ').slice(0, 400)

await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(500)
const cardEn = page.locator('.card').filter({ hasText: 'Coach' }).last()
await cardEn.scrollIntoViewIfNeeded()
await ask(cardEn, 'what chest work do I have', 'Ask')
await cardEn.screenshot({ path: `${out}43-coach-bodypart-en.png` })
const bodyEn = (await cardEn.textContent())?.replace(/\s+/g, ' ').slice(0, 400)

await page.getByRole('button', { name: 'Shoulder hurts?', exact: true }).click()
await page.waitForTimeout(400)
await cardEn.screenshot({ path: `${out}44-coach-pain-en.png` })
const painEn = (await cardEn.textContent())?.replace(/\s+/g, ' ').slice(0, 400)

console.log(JSON.stringify({ bodyAr, painAr, libAr, bodyEn, painEn, errors }, null, 2))
await browser.close()
