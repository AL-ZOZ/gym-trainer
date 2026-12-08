import { EXERCISE_BY_ID } from '../data/exercises'
import { MUSCLES } from '../data/muscles'
import type { MuscleId } from '../data/types'
import type { Program } from './types'

export interface MuscleVolume {
  muscle: MuscleId
  sets: number
}

// Working sets per muscle per week. A primary mover counts a full set, a
// secondary mover half a set, which is the usual way volume landmarks are
// counted when an exercise trains more than one muscle.
export function weeklyVolume(program: Program): MuscleVolume[] {
  const totals = new Map<MuscleId, number>()
  for (const day of program.days) {
    for (const slot of day.slots) {
      const ex = EXERCISE_BY_ID[slot.exerciseId]
      if (!ex) continue
      for (const m of ex.primary) totals.set(m, (totals.get(m) ?? 0) + slot.sets)
      for (const m of ex.secondary) totals.set(m, (totals.get(m) ?? 0) + slot.sets * 0.5)
    }
  }
  return MUSCLES.map((m) => ({ muscle: m.id, sets: Math.round((totals.get(m.id) ?? 0) * 10) / 10 }))
}

export const MIN_WEEKLY_SETS = 6
export const MAX_WEEKLY_SETS = 26

export function underTrained(program: Program): MuscleVolume[] {
  return weeklyVolume(program).filter((v) => v.sets > 0 && v.sets < MIN_WEEKLY_SETS)
}

export function untrained(program: Program): MuscleVolume[] {
  return weeklyVolume(program).filter((v) => v.sets === 0)
}
