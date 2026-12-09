import { chromium } from 'playwright'
const url = process.env.URL ?? 'http://localhost:4173/'
const out = `${process.cwd()}/shots/`
const log = []
const browser = await chromium.launch()
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'ar-EG',
  isMobile: true,
  hasTouch: true,
})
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

await page.getByRole('button', { name: 'الجسم', exact: true }).first().click()
await page.waitForTimeout(2500)

const stage = page.locator('.anatomy-stage').first()
const box = await stage.boundingBox()
log.push({ stage: box })
await page.screenshot({ path: `${out}90-anatomy-before.png` })

const probe = async (fx, fy, label) => {
  const x = box.x + box.width * fx
  const y = box.y + box.height * fy
  const el = await page.evaluate(([px, py]) => {
    const e = document.elementFromPoint(px, py)
    return e ? `${e.tagName}.${e.className}` : 'none'
  }, [x, y])
  await page.touchscreen.tap(x, y)
  await page.waitForTimeout(350)
  const after = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.card')].map((c) => c.textContent?.replace(/\s+/g, ' ').slice(0, 90))
    const chips = [...document.querySelectorAll('.card .chip')].map((c) => c.textContent?.trim())
    const cardsInView = [...document.querySelectorAll('.card')].filter((c) => {
      const r = c.getBoundingClientRect()
      return r.top < window.innerHeight && r.bottom > 0
    }).length
    return { cards, chips, cardsInView, scrollY: window.scrollY }
  })
  log.push({ label, at: [Math.round(x), Math.round(y)], elementAtPoint: el, ...after })
  await page.screenshot({ path: `${out}91-anatomy-tap-${label}.png` })
  // close any group/muscle card so the next tap starts clean
  const close = page.locator('.card .lang-btn').first()
  if (await close.count()) { await close.click().catch(() => {}); await page.waitForTimeout(250) }
}

await probe(0.5, 0.34, 'chest')
await probe(0.38, 0.28, 'shoulderL')
await probe(0.5, 0.55, 'abs')
await probe(0.44, 0.75, 'thigh')
await probe(0.3, 0.52, 'forearm')

console.log(JSON.stringify(log, null, 1))
await browser.close()
