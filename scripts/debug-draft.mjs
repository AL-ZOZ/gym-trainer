import { chromium } from 'playwright'
const url = process.env.URL ?? 'http://localhost:4173/'
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-EG' })
const page = await ctx.newPage()
const logs = []
page.on('console', (m) => logs.push(m.text()))
const read = (store, key) =>
  page.evaluate(
    ([store, key]) =>
      new Promise((res) => {
        const req = indexedDB.open('gym-trainer')
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction(store, 'readonly')
          const g = tx.objectStore(store).get(key)
          g.onsuccess = () => res(g.result ?? null)
          g.onerror = () => res('ERR')
        }
        req.onerror = () => res('OPENERR')
      }),
    [store, key],
  )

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

const program1 = await read('programs', 'current')
await page.getByRole('button', { name: 'ابدأ الجلسة', exact: true }).click()
await page.waitForTimeout(400)
const sessionFirst = (await page.locator('main').first().textContent())?.replace(/\s+/g, ' ').slice(0, 120)
const r = page.locator('.set-input[aria-label="عدة"]')
const w = page.locator('.set-input[aria-label="وزن"]')
for (const i of [0, 1]) {
  await r.nth(i).fill('10'); await w.nth(i).fill('60')
  await page.getByRole('button', { name: 'خلصت', exact: true }).nth(i).click()
  await page.waitForTimeout(150)
}
await page.waitForTimeout(700)
const draft1 = await read('settings', 'sessionDraft')

await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(700)
const program2 = await read('programs', 'current')
const draft2 = await read('settings', 'sessionDraft')

console.log(JSON.stringify({
  program1Days: program1?.days?.map((d) => ({ key: d.key, slots: d.slots.map((s) => s.exerciseId) })),
  program2Days: program2?.days?.map((d) => ({ key: d.key, slots: d.slots.map((s) => s.exerciseId) })),
  draft1: draft1 && (() => { const d = JSON.parse(draft1.value); return { dayKey: d.dayKey, entries: d.entries.map((e) => ({ id: e.exerciseId, sets: e.sets.map((s) => [s.reps, s.weightKg, s.done]) })) } })(),
  draft2: draft2 && (() => { const d = JSON.parse(draft2.value); return { dayKey: d.dayKey, updatedAt: d.updatedAt, entries: d.entries.map((e) => ({ id: e.exerciseId, sets: e.sets.map((s) => [s.reps, s.weightKg, s.done]) })) } })(),
  logs,
  sessionFirst,
}, null, 2))
await browser.close()
