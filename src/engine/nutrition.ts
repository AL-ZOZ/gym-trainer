import type { Goal, Profile } from '../data/profile'

// Daily targets, derived from the profile only. This is the optional part of
// the app: the training is the point, and these are estimates from a published
// formula, not a prescription. Every number here is traceable to a field the
// person entered, which is what keeps it honest.
export interface NutritionTargets {
  complete: boolean
  missing: Array<'age' | 'heightCm' | 'weightKg'>
  bmr: number
  maintenance: number
  calories: number
  proteinG: number
  fatG: number
  carbsG: number
  activity: number
  adjustment: number
}

// Mifflin-St Jeor needs a sex term; when it is unspecified the two constants
// are averaged so the estimate stays in the middle instead of guessing.
const SEX_TERM = { male: 5, female: -161, unspecified: -78 } as const

const ACTIVITY: Array<{ upTo: number; factor: number }> = [
  { upTo: 1, factor: 1.2 },
  { upTo: 3, factor: 1.375 },
  { upTo: 5, factor: 1.55 },
  { upTo: 7, factor: 1.725 },
]

const GOAL_ADJUST: Record<Goal, number> = {
  hypertrophy: 0.1,
  strength: 0.05,
  fatLoss: -0.2,
  recomp: -0.1,
  fitness: 0,
  endurance: 0,
}

const PROTEIN_PER_KG: Record<Goal, number> = {
  hypertrophy: 1.8,
  strength: 1.8,
  fatLoss: 2.2,
  recomp: 2,
  fitness: 1.6,
  endurance: 1.6,
}

const FAT_SHARE = 0.25

function round5(n: number): number {
  return Math.round(n / 5) * 5
}

export function activityFactor(daysPerWeek: number | null): number {
  const days = daysPerWeek ?? 3
  return ACTIVITY.find((band) => days <= band.upTo)?.factor ?? 1.725
}

export function nutritionTargets(profile: Profile): NutritionTargets {
  const missing: NutritionTargets['missing'] = []
  if (!profile.age) missing.push('age')
  if (!profile.heightCm) missing.push('heightCm')
  if (!profile.weightKg) missing.push('weightKg')
  if (missing.length > 0) {
    return {
      complete: false,
      missing,
      bmr: 0,
      maintenance: 0,
      calories: 0,
      proteinG: 0,
      fatG: 0,
      carbsG: 0,
      activity: activityFactor(profile.daysPerWeek),
      adjustment: 0,
    }
  }

  const weight = profile.weightKg as number
  const height = profile.heightCm as number
  const age = profile.age as number
  const goal: Goal = profile.goal ?? 'fitness'

  const bmr = 10 * weight + 6.25 * height - 5 * age + SEX_TERM[profile.sex]
  const activity = activityFactor(profile.daysPerWeek)
  const maintenance = bmr * activity
  const adjustment = GOAL_ADJUST[goal]

  // A cut never goes under a small buffer above resting needs, so the target
  // cannot talk someone into eating below what their body burns at rest.
  const floor = bmr * 1.1
  const calories = round5(Math.max(maintenance * (1 + adjustment), floor))

  const proteinG = round5(PROTEIN_PER_KG[goal] * weight)
  const fatG = round5((calories * FAT_SHARE) / 9)
  const carbsG = round5(Math.max(0, (calories - proteinG * 4 - fatG * 9) / 4))

  return {
    complete: true,
    missing,
    bmr: Math.round(bmr),
    maintenance: Math.round(maintenance),
    calories,
    proteinG,
    fatG,
    carbsG,
    activity,
    adjustment,
  }
}
