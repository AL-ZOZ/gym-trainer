import type { Exercise, MuscleId } from '../types'
import { EXERCISE_DB } from './database'

export const ALL_EXERCISES: Exercise[] = EXERCISE_DB

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(
  ALL_EXERCISES.map((e) => [e.id, e]),
)

export function exercisesForMuscle(id: MuscleId): Exercise[] {
  return ALL_EXERCISES.filter((e) => e.primary.includes(id) || e.secondary.includes(id))
}

export function coveredMuscles(): Set<MuscleId> {
  const set = new Set<MuscleId>()
  for (const e of ALL_EXERCISES) {
    for (const m of e.primary) set.add(m)
  }
  return set
}
