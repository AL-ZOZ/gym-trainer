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

// two sessions earlier this week, so the answer has real numbers
await page.evaluate(async () => {
  const records = [1, 3].map((daysAgo, i) => ({
    id: `log-week-${i}`,
    date: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    programDayKey: 'upper-a',
    entries: [
      {
        exerciseId: 'barbell-bench-press',
        sets: Array.from({ length: 4 }, () => ({ reps: 8, weightKg: 60, done: true })),
      },
    ],
    minutes: 50,
    volumeKg: 1920,
  }))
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

const coach = page.locator('.card').filter({ hasText: 'المدرب' }).first()
await coach.scrollIntoViewIfNeeded()
await coach.getByRole('button', { name: 'الأسبوع ده', exact: true }).click()
await page.waitForTimeout(400)
await coach.screenshot({ path: `${out}75-coach-week-ar.png` })
const arText = (await coach.textContent())?.replace(/\s+/g, ' ').slice(0, 220)

await page.getByRole('button', { name: 'EN', exact: true }).click()
await page.waitForTimeout(600)
const coachEn = page.locator('.card').filter({ hasText: 'Coach' }).first()
await coachEn.scrollIntoViewIfNeeded()
await coachEn.getByRole('button', { name: 'this week', exact: true }).click()
await page.waitForTimeout(400)
await coachEn.screenshot({ path: `${out}76-coach-week-en.png` })
const enText = (await coachEn.textContent())?.replace(/\s+/g, ' ').slice(0, 220)

console.log(JSON.stringify({ arText, enText, errors }, null, 2))
await browser.close()
