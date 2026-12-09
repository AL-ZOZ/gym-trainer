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

const daySlots = async () => page.locator('.editor .plan-item').count()
const dose = async () => (await page.locator('.editor .plan-item .plan-dose').first().textContent())?.trim()

// open the editor from today's card
await page.getByRole('button', { name: 'عدّل النهارده', exact: true }).click()
await page.waitForTimeout(400)
await page.screenshot({ path: `${out}56-editor-ar.png` })
await page.locator('.editor').evaluate((el) => { el.scrollTop = el.scrollHeight })
await page.waitForTimeout(300)
await page.screenshot({ path: `${out}56b-editor-ar-bottom.png` })
await page.locator('.editor').evaluate((el) => { el.scrollTop = 0 })
await page.waitForTimeout(200)
const slotsBefore = await daySlots()
const doseBefore = await dose()

// one more set on the first exercise
await page.getByRole('button', { name: 'زوّد مجموعة', exact: true }).first().click()
await page.waitForTimeout(250)
const doseAfterSet = await dose()

// drop the first exercise
await page.getByRole('button', { name: /^احذف:/ }).first().click()
await page.waitForTimeout(250)
const slotsAfterRemove = await daySlots()

// add one from the suggestion list
const addBtn = page.locator('.editor-add .btn.tiny').first()
const addLabel = (await addBtn.textContent())?.trim()
await addBtn.click()
await page.waitForTimeout(250)
const slotsAfterAdd = await daySlots()
await page.screenshot({ path: `${out}57-editor-ar-after.png` })

// close and check the plan card took the edits
await page.getByRole('button', { name: 'إغلاق', exact: true }).click()
await page.waitForTimeout(400)
await page.locator('.card').filter({ hasText: 'خطة النهارده' }).first().screenshot({ path: `${out}58-plan-after-ar.png` })
const cardSlots = await page.locator('.card').filter({ hasText: 'خطة النهارده' }).locator('.plan-item').count()

// open another day from the week list
await page.locator('.week summary').click()
await page.waitForTimeout(300)
await page.locator('.week-btn').nth(1).click()
await page.waitForTimeout(400)
const otherDayTitle = (await page.locator('.editor h2').textContent())?.trim()
await page.screenshot({ path: `${out}59-editor-other-day-ar.png` })
await page.getByRole('button', { name: 'إغلاق', exact: true }).click()
await page.waitForTimeout(300)

// English
await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'Edit today', exact: true }).click()
await page.waitForTimeout(400)
await page.screenshot({ path: `${out}60-editor-en.png` })
await page.locator('.editor').evaluate((el) => { el.scrollTop = el.scrollHeight })
await page.waitForTimeout(300)
await page.screenshot({ path: `${out}60b-editor-en-bottom.png` })
const enTitle = (await page.locator('.editor h2').textContent())?.trim()
const enAdd = (await page.locator('.editor-add h3').textContent())?.trim()

console.log(JSON.stringify({ slotsBefore, doseBefore, doseAfterSet, slotsAfterRemove, slotsAfterAdd, addLabel, cardSlots, otherDayTitle, enTitle, enAdd, errors }, null, 2))
await browser.close()
