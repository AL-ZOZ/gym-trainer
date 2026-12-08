import type { Equipment, Level } from './types'

export type Sex = 'male' | 'female' | 'unspecified'
export type Goal = 'hypertrophy' | 'strength' | 'fatLoss' | 'recomp' | 'fitness' | 'endurance'
export type Place = 'commercialGym' | 'homeGym' | 'bodyweightOnly'
export type Lang = 'ar' | 'en'

export interface Profile {
  id: 'current'
  age: number | null
  sex: Sex
  heightCm: number | null
  weightKg: number | null
  experience: Level | null
  goal: Goal | null
  place: Place | null
  equipment: Equipment[]
  daysPerWeek: number | null
  sessionMinutes: number | null
  injuries: string
  preferences: string
  language: Lang
  updatedAt: string
}

export const EMPTY_PROFILE: Profile = {
  id: 'current',
  age: null,
  sex: 'unspecified',
  heightCm: null,
  weightKg: null,
  experience: null,
  goal: null,
  place: null,
  equipment: [],
  daysPerWeek: null,
  sessionMinutes: null,
  injuries: '',
  preferences: '',
  language: 'ar',
  updatedAt: '',
}

export const GOALS: Goal[] = ['hypertrophy', 'strength', 'fatLoss', 'recomp', 'fitness', 'endurance']
export const PLACES: Place[] = ['commercialGym', 'homeGym', 'bodyweightOnly']
export const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced']
export const EQUIPMENT_LIST: Equipment[] = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'smith',
  'bodyweight',
  'band',
  'kettlebell',
]

export interface FieldError {
  field: string
  code: string
}

export function validateBasics(p: Profile): FieldError[] {
  const e: FieldError[] = []
  if (p.age === null || !Number.isFinite(p.age)) e.push({ field: 'age', code: 'required' })
  else if (p.age < 13 || p.age > 90) e.push({ field: 'age', code: 'range' })
  if (p.heightCm === null || !Number.isFinite(p.heightCm)) e.push({ field: 'heightCm', code: 'required' })
  else if (p.heightCm < 120 || p.heightCm > 230) e.push({ field: 'heightCm', code: 'range' })
  if (p.weightKg === null || !Number.isFinite(p.weightKg)) e.push({ field: 'weightKg', code: 'required' })
  else if (p.weightKg < 30 || p.weightKg > 250) e.push({ field: 'weightKg', code: 'range' })
  return e
}

export function validateTraining(p: Profile): FieldError[] {
  const e: FieldError[] = []
  if (!p.experience) e.push({ field: 'experience', code: 'required' })
  if (!p.goal) e.push({ field: 'goal', code: 'required' })
  return e
}

export function validatePlace(p: Profile): FieldError[] {
  const e: FieldError[] = []
  if (!p.place) e.push({ field: 'place', code: 'required' })
  if (p.equipment.length === 0) e.push({ field: 'equipment', code: 'required' })
  return e
}

export function validateSchedule(p: Profile): FieldError[] {
  const e: FieldError[] = []
  if (p.daysPerWeek === null) e.push({ field: 'daysPerWeek', code: 'required' })
  else if (p.daysPerWeek < 1 || p.daysPerWeek > 7) e.push({ field: 'daysPerWeek', code: 'range' })
  if (p.sessionMinutes === null) e.push({ field: 'sessionMinutes', code: 'required' })
  else if (p.sessionMinutes < 20 || p.sessionMinutes > 180) e.push({ field: 'sessionMinutes', code: 'range' })
  return e
}

export function validateAll(p: Profile): FieldError[] {
  return [...validateBasics(p), ...validateTraining(p), ...validatePlace(p), ...validateSchedule(p)]
}

export function bmi(p: Profile): number | null {
  if (!p.heightCm || !p.weightKg) return null
  const m = p.heightCm / 100
  return Math.round((p.weightKg / (m * m)) * 10) / 10
}
