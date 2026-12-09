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
await page.waitForTimeout(400)

// Train every day and put a hold in the first day, so a hold's set row can be
// seen without waiting for a program that happens to schedule one.
await page.evaluate(async () => {
  await new Promise((resolve, reject) => {
    const req = indexedDB.open('gym-trainer')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      const tx = db.transaction(['programs', 'profiles'], 'readwrite')
      const programs = tx.objectStore('programs')
      const profiles = tx.objectStore('profiles')
      const getP = programs.get('current')
      const getProfile = profiles.getAll()
      tx.oncomplete = () => { db.close(); resolve(null) }
      tx.onerror = () => reject(tx.error)
      getP.onsuccess = () => {
        const program = getP.result
        if (!program) return
        program.daysPerWeek = 7
        for (const day of program.days) {
          if (!day.slots.some((s) => s.exerciseId === 'plank')) {
            day.slots.push({ exerciseId: 'plank', sets: 3, repsLow: 30, repsHigh: 45, restSec: 60, rpe: 7 })
          }
        }
        programs.put(program)
      }
      getProfile.onsuccess = () => {
        for (const profile of getProfile.result) {
          profile.daysPerWeek = 7
          profiles.put(profile)
        }
      }
    }
  })
})
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(700)

await page.getByRole('button', { name: 'ابدأ الجلسة', exact: true }).click()
await page.waitForTimeout(600)
const plankCard = page.locator('.card').filter({ hasText: 'البلانك' }).first()
let inputsInRow = null
let labels = null
if ((await plankCard.count()) > 0) {
  await plankCard.scrollIntoViewIfNeeded()
  await page.waitForTimeout(200)
  await plankCard.screenshot({ path: `${out}72-hold-set-row-ar.png` })
  const row = plankCard.locator('.set-row').first()
  inputsInRow = await row.locator('input').count()
  labels = await row.locator('input').evaluateAll((els) => els.map((e) => e.getAttribute('placeholder')))
}

await page.screenshot({ path: `${out}72b-session-ar.png` })
console.log(JSON.stringify({ plankCards: await plankCard.count(), inputsInRow, labels, errors }, null, 2))
await browser.close()
