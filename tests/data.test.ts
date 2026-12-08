import { describe, expect, it } from 'vitest'
import { ALL_EXERCISES, EXERCISE_BY_ID, coveredMuscles, exercisesForMuscle } from '../src/data/exercises'
import { MUSCLES, MUSCLE_BY_ID } from '../src/data/muscles'
import type { Category, Equipment, Level, Mechanics, MuscleId } from '../src/data/types'
import {
  EMPTY_PROFILE,
  EQUIPMENT_LIST,
  GOALS,
  LEVELS,
  PLACES,
  bmi,
  validateAll,
  validateBasics,
  validatePlace,
  validateSchedule,
  validateTraining,
  type Profile,
} from '../src/data/profile'

const CATEGORIES: Category[] = ['chest', 'back', 'shoulders', 'arms', 'core', 'legs', 'fullbody']
const EQUIP: Equipment[] = ['barbell', 'dumbbell', 'machine', 'cable', 'smith', 'bodyweight', 'band', 'kettlebell']
const LEVELS_OK: Level[] = ['beginner', 'intermediate', 'advanced']
const MECH: Mechanics[] = ['compound', 'isolation']

describe('exercise library', () => {
  it('has 45 or more exercises with unique ids', () => {
    expect(ALL_EXERCISES.length).toBeGreaterThanOrEqual(45)
    expect(new Set(ALL_EXERCISES.map((e) => e.id)).size).toBe(ALL_EXERCISES.length)
    expect(Object.keys(EXERCISE_BY_ID).length).toBe(ALL_EXERCISES.length)
  })

  it('every exercise is complete in both languages', () => {
    for (const e of ALL_EXERCISES) {
      expect(e.nameEn.trim().length, `${e.id} nameEn`).toBeGreaterThan(2)
      expect(e.nameAr.trim().length, `${e.id} nameAr`).toBeGreaterThan(2)
      expect(e.setupEn.trim().length, `${e.id} setupEn`).toBeGreaterThan(10)
      expect(e.setupAr.trim().length, `${e.id} setupAr`).toBeGreaterThan(10)
      expect(e.stepsEn.length, `${e.id} stepsEn`).toBe(3)
      expect(e.stepsAr.length, `${e.id} stepsAr`).toBe(3)
      for (const s of [...e.stepsEn, ...e.stepsAr]) expect(s.trim().length, `${e.id} step`).toBeGreaterThan(10)
      expect(e.breathingEn.trim().length, `${e.id} breathingEn`).toBeGreaterThan(5)
      expect(e.breathingAr.trim().length, `${e.id} breathingAr`).toBeGreaterThan(5)
      expect(e.mistakesEn.length, `${e.id} mistakesEn`).toBeGreaterThanOrEqual(2)
      expect(e.mistakesAr.length, `${e.id} mistakesAr`).toBe(e.mistakesEn.length)
      expect(e.cueEn.trim().length, `${e.id} cueEn`).toBeGreaterThan(5)
      expect(e.cueAr.trim().length, `${e.id} cueAr`).toBeGreaterThan(5)
    }
  })

  it('uses only known taxonomy values', () => {
    for (const e of ALL_EXERCISES) {
      expect(CATEGORIES).toContain(e.category)
      expect(EQUIP).toContain(e.equipment)
      expect(LEVELS_OK).toContain(e.level)
      expect(MECH).toContain(e.mechanics)
    }
  })

  it('maps every muscle reference to a real muscle and never duplicates one', () => {
    for (const e of ALL_EXERCISES) {
      expect(e.primary.length, `${e.id} primary`).toBeGreaterThan(0)
      for (const m of [...e.primary, ...e.secondary]) {
        expect(MUSCLE_BY_ID[m as MuscleId], `${e.id} -> ${m}`).toBeDefined()
      }
      const overlap = e.primary.filter((m) => e.secondary.includes(m))
      expect(overlap, `${e.id} lists a muscle as both primary and secondary`).toEqual([])
    }
  })

  it('gives every muscle in the model a direct exercise', () => {
    const covered = coveredMuscles()
    const missing = MUSCLES.filter((m) => !covered.has(m.id)).map((m) => m.id)
    expect(missing).toEqual([])
  })

  it('has a bilingual name and action for every muscle', () => {
    for (const m of MUSCLES) {
      expect(m.nameEn.trim().length).toBeGreaterThan(3)
      expect(m.nameAr.trim().length).toBeGreaterThan(3)
      expect(m.actionEn.trim().length).toBeGreaterThan(10)
      expect(m.actionAr.trim().length).toBeGreaterThan(10)
      expect(['upper', 'core', 'lower']).toContain(m.group)
    }
  })

  it('returns exercises for a muscle', () => {
    expect(exercisesForMuscle('pec_major').length).toBeGreaterThan(3)
    expect(exercisesForMuscle('soleus').length).toBeGreaterThan(0)
  })
})

const valid: Profile = {
  ...EMPTY_PROFILE,
  age: 24,
  heightCm: 175,
  weightKg: 78,
  experience: 'beginner',
  goal: 'hypertrophy',
  place: 'commercialGym',
  equipment: ['barbell', 'dumbbell'],
  daysPerWeek: 4,
  sessionMinutes: 60,
  language: 'ar',
}

describe('profile validation', () => {
  it('rejects an empty profile on every step', () => {
    expect(validateBasics(EMPTY_PROFILE).length).toBe(3)
    expect(validateTraining(EMPTY_PROFILE).length).toBe(2)
    expect(validatePlace(EMPTY_PROFILE).length).toBe(2)
    expect(validateSchedule(EMPTY_PROFILE).length).toBe(2)
    expect(validateAll(EMPTY_PROFILE).length).toBe(9)
  })

  it('accepts a complete profile', () => {
    expect(validateAll(valid)).toEqual([])
  })

  it('rejects out of range numbers', () => {
    expect(validateBasics({ ...valid, age: 5 }).length).toBe(1)
    expect(validateBasics({ ...valid, heightCm: 260 }).length).toBe(1)
    expect(validateBasics({ ...valid, weightKg: 5 }).length).toBe(1)
    expect(validateSchedule({ ...valid, daysPerWeek: 9 }).length).toBe(1)
    expect(validateSchedule({ ...valid, sessionMinutes: 10 }).length).toBe(1)
  })

  it('requires at least one equipment option', () => {
    expect(validatePlace({ ...valid, equipment: [] }).length).toBe(1)
  })

  it('computes bmi from height and weight', () => {
    expect(bmi(valid)).toBe(25.5)
    expect(bmi(EMPTY_PROFILE)).toBeNull()
  })

  it('exposes the taxonomy lists the ui renders', () => {
    expect(LEVELS.length).toBe(3)
    expect(GOALS.length).toBe(6)
    expect(PLACES.length).toBe(3)
    expect(EQUIPMENT_LIST.length).toBe(8)
  })
})
