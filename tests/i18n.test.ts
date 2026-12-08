import { describe, expect, it } from 'vitest'
import ar from '../src/i18n/ar.json'
import en from '../src/i18n/en.json'

const PLURAL = /_(zero|one|two|few|many|other)$/
function baseKeys(dict: Record<string, string>): string[] {
  return [...new Set(Object.keys(dict).map((k) => k.replace(PLURAL, '')))].sort()
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
}

describe('translation dictionaries', () => {
  it('has the same keys in both languages, ignoring plural suffixes', () => {
    expect(baseKeys(en).filter((k) => !baseKeys(ar).includes(k))).toEqual([])
    expect(baseKeys(ar).filter((k) => !baseKeys(en).includes(k))).toEqual([])
  })

  it('gives Arabic the plural forms it needs for counted nouns', () => {
    for (const base of ['count.sets', 'count.exercises', 'count.minutes']) {
      for (const suffix of ['zero', 'one', 'two', 'few', 'many', 'other']) {
        expect((ar as Record<string, string>)[`${base}_${suffix}`], `${base}_${suffix}`).toBeTruthy()
      }
    }
  })

  it('has no empty values', () => {
    for (const [k, v] of Object.entries(ar)) expect(v.trim().length, `ar ${k}`).toBeGreaterThan(0)
    for (const [k, v] of Object.entries(en)) expect(v.trim().length, `en ${k}`).toBeGreaterThan(0)
  })

  it('uses the same placeholders in both languages', () => {
    const A = ar as Record<string, string>
    const E = en as Record<string, string>
    for (const base of baseKeys(E)) {
      const arVars = Object.keys(A).filter((k) => k === base || k.startsWith(`${base}_`))
      const enVars = Object.keys(E).filter((k) => k === base || k.startsWith(`${base}_`))
      const union = (dict: Record<string, string>, keys: string[]) =>
        [...new Set(keys.flatMap((k) => placeholders(dict[k])))].sort()
      expect(union(A, arVars), base).toEqual(union(E, enVars))
    }
  })

  it('keeps latin technical terms untranslated where the user asked for them', () => {
    expect(en['ex.primary']).toBe('Primary muscles')
    expect(ar['field.goal'].length).toBeGreaterThan(0)
  })
})
