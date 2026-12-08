import type { Exercise, MuscleId } from '../types'
import { CHEST } from './chest'
import { BACK } from './back'
import { SHOULDERS } from './shoulders'
import { ARMS } from './arms'
import { CORE } from './core'
import { LEGS } from './legs'
import { FULLBODY } from './fullbody'
import { EXTRAS } from './extras'

export const ALL_EXERCISES: Exercise[] = [
  ...CHEST,
  ...BACK,
  ...SHOULDERS,
  ...ARMS,
  ...CORE,
  ...LEGS,
  ...FULLBODY,
  ...EXTRAS,
]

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
