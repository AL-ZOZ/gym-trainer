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

const card = page.locator('.card').filter({ hasText: 'تقدمك' }).first()
await card.scrollIntoViewIfNeeded()
await card.screenshot({ path: `${out}61-progress-empty-ar.png` })

// Seed six weeks worth of sessions so the chart has something real to draw.
await page.evaluate(async () => {
  const daysAgo = [21, 15, 8, 6, 2, 1]
  const volumes = [3200, 4100, 3900, 5200, 4600, 5100]
  const minutes = [45, 52, 48, 66, 55, 61]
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
      entries: ids[i].map((exerciseId) => ({
        exerciseId,
        sets: Array.from({ length: 4 }, () => ({ reps: 8, weightKg: 60, done: true })),
      })),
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

const card2 = page.locator('.card').filter({ hasText: 'تقدمك' }).first()
await card2.scrollIntoViewIfNeeded()
await card2.screenshot({ path: `${out}62-progress-card-ar.png` })
const cardText = (await card2.textContent())?.replace(/\s+/g, ' ').slice(0, 160)

await page.getByRole('button', { name: 'شوف التحليل الكامل', exact: true }).click()
await page.waitForTimeout(500)
await page.screenshot({ path: `${out}63-progress-full-ar.png` })
await page.locator('.editor').evaluate((el) => { el.scrollTop = el.scrollHeight })
await page.waitForTimeout(300)
await page.screenshot({ path: `${out}63b-progress-full-ar-bottom.png` })
const sheetText = (await page.locator('.editor-inner').textContent())?.replace(/\s+/g, ' ').slice(0, 400)
await page.getByRole('button', { name: 'إغلاق', exact: true }).click()
await page.waitForTimeout(300)

await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(500)
await page.getByRole('button', { name: 'See the full breakdown', exact: true }).click()
await page.waitForTimeout(500)
await page.screenshot({ path: `${out}64-progress-en.png` })

console.log(JSON.stringify({ cardText, sheetText, errors }, null, 2))
await browser.close()
