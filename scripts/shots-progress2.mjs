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
await page.waitForTimeout(500)

// Six weeks of sessions with the bench press climbing, so a trend exists.
await page.evaluate(async () => {
  const daysAgo = [21, 15, 8, 6, 2, 1]
  const volumes = [3200, 4100, 3900, 5200, 4600, 5100]
  const minutes = [45, 52, 48, 66, 55, 61]
  const benchWeights = [50, 52.5, 55, 57.5, 60, 62.5]
  const ids = [
    ['barbell-bench-press', 'barbell-row', 'barbell-curl'],
    ['back-squat', 'romanian-deadlift', 'plank'],
    ['barbell-bench-press', 'lat-pulldown', 'barbell-curl'],
    ['back-squat', 'barbell-row', 'plank'],
    ['barbell-bench-press', 'seated-cable-row', 'barbell-curl'],
    ['back-squat', 'romanian-deadlift', 'plank'],
  ]
  const records = daysAgo.map((days, i) => {
    const when = new Date(Date.now() - days * 86400000)
    return {
      id: `log-seed-${i}`,
      date: when.toISOString(),
      programDayKey: i % 2 === 0 ? 'upper-a' : 'lower-a',
      entries: ids[i].map((exerciseId) => {
        // A plank is held, so it is logged in seconds with no load at all.
        const hold = exerciseId === 'plank'
        return {
          exerciseId,
          sets: Array.from({ length: 4 }, () => ({
            reps: hold ? 45 : 8,
            weightKg: hold ? null : exerciseId === 'barbell-bench-press' ? benchWeights[i] : 60,
            done: true,
          })),
        }
      }),
      minutes: minutes[i],
      volumeKg: volumes[i],
    }
  })
  await new Promise((resolve, reject) => {
    const req = indexedDB.open('gym-trainer')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction('logs', 'readwrite')
      for (const r of records) tx.objectStore('logs').put(r)
      tx.oncomplete = () => { db.close(); resolve(null) }
      tx.onerror = () => reject(tx.error)
    }
  })
})
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(600)

await page.getByRole('button', { name: 'شوف التحليل الكامل', exact: true }).click()
await page.waitForTimeout(500)
const byEx = page.locator('.card.tight').filter({ hasText: 'التمارين اللي بتكررها' }).first()
await byEx.scrollIntoViewIfNeeded()
await page.waitForTimeout(200)
await byEx.screenshot({ path: `${out}69-progress-by-exercise-ar.png` })
const rows = (await byEx.locator('.plan-row').allTextContents()).map((s) => s.replace(/\s+/g, ' ').trim())

// tapping the top row has to open that exercise's own history
await byEx.locator('.plan-row').first().click()
await page.waitForTimeout(600)
const detailTitle = (await page.locator('.brand-name').first().textContent())?.trim()
const detailHasHistory = await page.locator('.hist-bars').count()
await page.screenshot({ path: `${out}70-progress-drilldown-ar.png` })
const histCard = page.locator('.card').filter({ hasText: 'سجلي في التمرين ده' }).first()
if ((await histCard.count()) > 0) {
  await histCard.scrollIntoViewIfNeeded()
  await page.waitForTimeout(200)
  await histCard.screenshot({ path: `${out}70b-plank-history-ar.png` })
}
const histText = (await histCard.textContent())?.replace(/\s+/g, ' ').slice(0, 200)

await page.getByRole('button', { name: 'إغلاق', exact: true }).click()
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(600)
await page.getByRole('button', { name: 'See the full breakdown', exact: true }).click()
await page.waitForTimeout(500)
const byExEn = page.locator('.card.tight').filter({ hasText: 'The exercises you keep doing' }).first()
await byExEn.scrollIntoViewIfNeeded()
await page.waitForTimeout(200)
await byExEn.screenshot({ path: `${out}71-progress-by-exercise-en.png` })
const rowsEn = (await byExEn.locator('.plan-row').allTextContents()).map((s) => s.replace(/\s+/g, ' ').trim())

console.log(JSON.stringify({ rows, rowsEn, detailTitle, detailHasHistory, histText, errors }, null, 2))
await browser.close()
