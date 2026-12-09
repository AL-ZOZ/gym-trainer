import { describe, expect, it } from 'vitest'
import { activityFactor, nutritionTargets } from '../src/engine/nutrition'
import { EMPTY_PROFILE } from '../src/data/profile'
import type { Profile } from '../src/data/profile'

const base: Profile = {
  ...EMPTY_PROFILE,
  age: 24,
  sex: 'male',
  heightCm: 175,
  weightKg: 78,
  goal: 'hypertrophy',
  daysPerWeek: 4,
}

describe('nutrition targets', () => {
  it('works out the numbers for a full profile', () => {
    const n = nutritionTargets(base)
    expect(n.complete).toBe(true)
    expect(n.bmr).toBe(1759)
    expect(n.maintenance).toBe(2726)
    expect(n.calories).toBe(3000)
    expect(n.proteinG).toBe(140)
    expect(n.fatG).toBe(85)
    expect(n.carbsG).toBe(420)
  })

  it('macro calories add back up to the calorie target', () => {
    const n = nutritionTargets(base)
    const fromMacros = n.proteinG * 4 + n.fatG * 9 + n.carbsG * 4
    expect(Math.abs(fromMacros - n.calories)).toBeLessThanOrEqual(20)
  })

  it('lifts a cut back to a buffer above resting needs', () => {
    const lean: Profile = { ...base, sex: 'female', age: 30, heightCm: 160, weightKg: 60, goal: 'fatLoss', daysPerWeek: 1 }
    const n = nutritionTargets(lean)
    expect(n.adjustment).toBeLessThan(0)
    expect(n.calories).toBeGreaterThanOrEqual(Math.round(n.bmr * 1.1) - 5)
  })

  it('asks for the profile fields it is missing instead of guessing', () => {
    const n = nutritionTargets({ ...base, weightKg: null, age: null })
    expect(n.complete).toBe(false)
    expect(n.missing).toEqual(['age', 'weightKg'])
    expect(n.calories).toBe(0)
  })

  it('keeps an unspecified sex between the two constants', () => {
    const male = nutritionTargets({ ...base, sex: 'male' })
    const female = nutritionTargets({ ...base, sex: 'female' })
    const none = nutritionTargets({ ...base, sex: 'unspecified' })
    expect(none.bmr).toBeLessThan(male.bmr)
    expect(none.bmr).toBeGreaterThan(female.bmr)
  })

  it('scales the activity factor with the training days', () => {
    expect(activityFactor(0)).toBe(1.2)
    expect(activityFactor(3)).toBe(1.375)
    expect(activityFactor(4)).toBe(1.55)
    expect(activityFactor(6)).toBe(1.725)
    expect(activityFactor(null)).toBe(1.375)
  })

  it('gives more protein per kilo on a cut than at maintenance', () => {
    const cut = nutritionTargets({ ...base, goal: 'fatLoss' })
    const maintain = nutritionTargets({ ...base, goal: 'fitness' })
    expect(cut.proteinG).toBeGreaterThan(maintain.proteinG)
  })
})
