import { chromium } from 'playwright'
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const page = await ctx.newPage()
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' })
const inputs = page.locator('input.input')
await inputs.nth(0).fill('24'); await inputs.nth(1).fill('175'); await inputs.nth(2).fill('78')
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.getByRole('button', { name: 'متوسط', exact: true }).click()
await page.getByRole('button', { name: 'زيادة عضل', exact: true }).click()
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.getByRole('button', { name: 'جيم تجاري', exact: true }).click()
await page.getByRole('button', { name: 'بار', exact: true }).click()
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.getByRole('button', { name: '4', exact: true }).click()
await page.getByRole('button', { name: '60', exact: true }).click()
await page.getByRole('button', { name: 'التالي', exact: true }).click()
await page.getByRole('button', { name: 'احفظ الملف', exact: true }).click()
await page.waitForTimeout(600)
const info = await page.evaluate(() => {
  const b = document.querySelector('.lang-btn')
  const r = b.getBoundingClientRect()
  const cs = getComputedStyle(b)
  return {
    doc: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth },
    btn: { left: r.left, right: r.right, width: r.width, scrollWidth: b.scrollWidth, clientWidth: b.clientWidth, text: b.textContent, dir: cs.direction, padding: cs.padding, fontSize: cs.fontSize, overflow: cs.overflow },
    dpr: window.devicePixelRatio,
  }
})
console.log(JSON.stringify(info, null, 1))
await browser.close()
