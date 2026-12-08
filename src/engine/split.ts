import type { MuscleId } from '../data/types'

export interface DayTemplate {
  key: string
  nameEn: string
  nameAr: string
  focus: MuscleId[]
}

const FULL_A: DayTemplate = {
  key: 'full-a',
  nameEn: 'Full body A',
  nameAr: 'جسم كامل أ',
  focus: ['quads', 'pec_major', 'lats', 'delt_lat', 'rectus_abdominis'],
}
const FULL_B: DayTemplate = {
  key: 'full-b',
  nameEn: 'Full body B',
  nameAr: 'جسم كامل ب',
  focus: ['hamstrings', 'glute_max', 'rhomboids', 'delt_ant', 'obliques_ext'],
}
const FULL_C: DayTemplate = {
  key: 'full-c',
  nameEn: 'Full body C',
  nameAr: 'جسم كامل ج',
  focus: ['glute_max', 'lats', 'pec_minor', 'biceps', 'triceps'],
}
const UPPER: DayTemplate = {
  key: 'upper',
  nameEn: 'Upper body',
  nameAr: 'الجزء العلوي',
  focus: ['pec_major', 'lats', 'delt_ant', 'delt_lat', 'delt_post', 'rhomboids', 'biceps', 'triceps'],
}
const LOWER: DayTemplate = {
  key: 'lower',
  nameEn: 'Lower body',
  nameAr: 'الجزء السفلي',
  focus: ['quads', 'hamstrings', 'glute_max', 'glute_med', 'gastroc', 'soleus', 'erector', 'adductors'],
}
const PUSH: DayTemplate = {
  key: 'push',
  nameEn: 'Push',
  nameAr: 'دفع',
  focus: ['pec_major', 'delt_ant', 'delt_lat', 'triceps', 'pec_minor'],
}
const PULL: DayTemplate = {
  key: 'pull',
  nameEn: 'Pull',
  nameAr: 'سحب',
  focus: ['lats', 'rhomboids', 'traps', 'delt_post', 'biceps', 'brachialis', 'forearm_flex'],
}
const LEGS: DayTemplate = {
  key: 'legs',
  nameEn: 'Legs',
  nameAr: 'أرجل',
  focus: ['quads', 'hamstrings', 'glute_max', 'glute_med', 'gastroc', 'soleus', 'adductors', 'tib_ant'],
}

export interface Split {
  id: string
  days: DayTemplate[]
}

// Split choice is a training decision, not a preference: it follows from how many
// days the person can actually train. Repeating a template twice a week is how
// 4-6 day splits keep each muscle at roughly twice-weekly frequency.
export function chooseSplit(daysPerWeek: number): Split {
  const n = Math.max(1, Math.min(7, Math.round(daysPerWeek)))
  if (n <= 2) return { id: `full-${n}`, days: [FULL_A, FULL_B].slice(0, n) }
  if (n === 3) return { id: 'full-3', days: [FULL_A, FULL_B, FULL_C] }
  if (n === 4) return { id: 'upper-lower-4', days: [UPPER, LOWER, UPPER, LOWER] }
  if (n === 5) return { id: 'ppl-ul-5', days: [PUSH, PULL, LEGS, UPPER, LOWER] }
  if (n === 6) return { id: 'ppl-6', days: [PUSH, PULL, LEGS, PUSH, PULL, LEGS] }
  return { id: 'ppl-ul-7', days: [PUSH, PULL, LEGS, UPPER, LOWER, FULL_A, FULL_B] }
}
