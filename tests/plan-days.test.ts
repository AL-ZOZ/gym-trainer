import { describe, expect, it } from 'vitest'
import { buildProgram, normalizeProgram, normalizeProgramDays } from '../src/engine/plan'
import { EMPTY_PROFILE } from '../src/data/profile'
import type { Profile } from '../src/data/profile'
import type { Program } from '../src/engine/types'

const profile = (over: Partial<Profile> = {}): Profile => ({
  ...EMPTY_PROFILE,
  age: 24,
  heightCm: 175,
  weightKg: 78,
  experience: 'intermediate',
  goal: 'hypertrophy',
  place: 'commercialGym',
  equipment: ['barbell', 'dumbbell', 'machine', 'cable'],
  daysPerWeek: 4,
  sessionMinutes: 60,
  ...over,
})

describe('program day identity', () => {
  it('gives every day of a week its own key', () => {
    for (const days of [2, 3, 4, 5, 6]) {
      const program = buildProgram(profile({ daysPerWeek: days }))
      const keys = program.days.map((d) => d.key)
      expect(new Set(keys).size).toBe(keys.length)
    }
  })

  it('tells two runs of the same template apart by name', () => {
    const program = buildProgram(profile({ daysPerWeek: 4 }))
    const uppers = program.days.filter((d) => d.key.startsWith('upper'))
    expect(uppers.length).toBe(2)
    expect(uppers[0].nameEn).not.toBe(uppers[1].nameEn)
    expect(uppers[0].nameAr).not.toBe(uppers[1].nameAr)
    expect(uppers[0].key).not.toBe(uppers[1].key)
  })

  it('leaves a day that only appears once untouched', () => {
    const day = { key: 'upper', nameEn: 'Upper body', nameAr: 'الجزء العلوي' }
    expect(normalizeProgramDays([day])).toEqual([day])
  })

  it('re-keys a program saved before keys were unique', () => {
    const program = buildProgram(profile({ daysPerWeek: 4 }))
    const legacy: Program = {
      ...program,
      days: program.days.map((d) => ({ ...d, key: d.key.replace(/-\d+$/, ''), nameEn: d.nameEn.replace(/ [A-G]$/, ''), nameAr: d.nameAr.replace(/ [أ-ي]$/, '') })),
    }
    expect(new Set(legacy.days.map((d) => d.key)).size).toBe(2)

    const fixed = normalizeProgram(legacy)
    expect(new Set(fixed.days.map((d) => d.key)).size).toBe(4)
    expect(fixed.days[0].slots).toEqual(legacy.days[0].slots)
  })

  it('is stable when run twice', () => {
    const once = normalizeProgramDays([
      { key: 'upper', nameEn: 'Upper body', nameAr: 'الجزء العلوي' },
      { key: 'upper', nameEn: 'Upper body', nameAr: 'الجزء العلوي' },
    ])
    const twice = normalizeProgramDays(once)
    expect(twice).toEqual(once)
    expect(once[0].key).toBe('upper-1')
    expect(once[1].nameEn).toBe('Upper body B')
  })
})
