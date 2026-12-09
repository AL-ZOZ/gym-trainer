import { chromium } from 'playwright'
const url = process.env.URL ?? 'http://localhost:4173/'
const out = `${process.cwd()}/shots/`
const log = []
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG', isMobile: true, hasTouch: true })
const page = await ctx.newPage()
page.on('pageerror', (e) => log.push(`pageerror: ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error') log.push(`console: ${m.text()}`) })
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
await page.waitForTimeout(600)

const jobs = [
  ['bench', 'ضغط البنش بالبار', [0.05, 2.2, 3.0, 3.85]],
  ['row', 'سحب البار من الانحناء', [0.05, 1.05, 2.1]],
  ['squat', 'القرفصاء بالبار (سكوات)', [0.05, 2.25, 3.5]],
]
for (const [key, name, times] of jobs) {
  await page.getByRole('button', { name: 'التمارين', exact: true }).first().click()
  await page.waitForTimeout(500)
  await page.getByText(name, { exact: true }).first().click()
  await page.waitForTimeout(500)
  const box = page.locator('.mover3d').first()
  await box.scrollIntoViewIfNeeded()
  await page.waitForTimeout(1200)
  for (const [i, t] of times.entries()) {
    await page.evaluate((v) => { window.__moverT = v }, t)
    await page.waitForTimeout(350)
    const phase = await box.evaluate((el) => el.dataset.phase)
    await box.screenshot({ path: `${out}mv-${key}-${i + 1}-${t}s.png` })
    log.push(`${key} t=${t} phase=${phase}`)
  }
  await page.evaluate(() => { delete window.__moverT })
  await page.waitForTimeout(200)
  const card = page.locator('.card').filter({ has: page.locator('.mover3d') }).first()
  await card.screenshot({ path: `${out}mv-${key}-card.png` })
  await page.screenshot({ path: `${out}mv-${key}-screen.png` })
  await page.getByRole('button', { name: 'إغلاق', exact: true }).click()
  await page.waitForTimeout(400)
}
console.log(JSON.stringify(log, null, 1))
await browser.close()
