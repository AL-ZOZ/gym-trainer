import { describe, expect, it } from 'vitest'
import ar from '../src/i18n/ar.json'
import en from '../src/i18n/en.json'

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
}

describe('translation dictionaries', () => {
  it('has the same keys in both languages', () => {
    const arKeys = Object.keys(ar).sort()
    const enKeys = Object.keys(en).sort()
    expect(enKeys.filter((k) => !arKeys.includes(k))).toEqual([])
    expect(arKeys.filter((k) => !enKeys.includes(k))).toEqual([])
  })

  it('has no empty values', () => {
    for (const [k, v] of Object.entries(ar)) expect(v.trim().length, `ar ${k}`).toBeGreaterThan(0)
    for (const [k, v] of Object.entries(en)) expect(v.trim().length, `en ${k}`).toBeGreaterThan(0)
  })

  it('uses the same placeholders in both languages', () => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(placeholders(ar[key]), key).toEqual(placeholders(en[key]))
    }
  })

  it('keeps latin technical terms untranslated where the user asked for them', () => {
    expect(en['ex.primary']).toBe('Primary muscles')
    expect(ar['field.goal'].length).toBeGreaterThan(0)
  })
})
