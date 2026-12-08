import type { Goal, Profile } from '../data/profile'
import type { Level, Mechanics } from '../data/types'
import type { Prescription } from './types'

interface Base {
  sets: number
  repsLow: number
  repsHigh: number
  restSec: number
  rpe: number
}

// Rep ranges follow the standard goal split: heavy low reps for strength, the
// 6-15 band for muscle, short rests and higher reps for fat loss and endurance.
const BY_GOAL: Record<Goal, { compound: Base; isolation: Base }> = {
  strength: {
    compound: { sets: 5, repsLow: 3, repsHigh: 5, restSec: 180, rpe: 8 },
    isolation: { sets: 3, repsLow: 8, repsHigh: 10, restSec: 90, rpe: 8 },
  },
  hypertrophy: {
    compound: { sets: 4, repsLow: 6, repsHigh: 10, restSec: 120, rpe: 8 },
    isolation: { sets: 3, repsLow: 10, repsHigh: 15, restSec: 60, rpe: 9 },
  },
  recomp: {
    compound: { sets: 4, repsLow: 8, repsHigh: 12, restSec: 90, rpe: 8 },
    isolation: { sets: 3, repsLow: 12, repsHigh: 15, restSec: 60, rpe: 9 },
  },
  fatLoss: {
    compound: { sets: 3, repsLow: 10, repsHigh: 15, restSec: 60, rpe: 8 },
    isolation: { sets: 3, repsLow: 12, repsHigh: 15, restSec: 45, rpe: 9 },
  },
  fitness: {
    compound: { sets: 3, repsLow: 8, repsHigh: 12, restSec: 90, rpe: 7 },
    isolation: { sets: 3, repsLow: 10, repsHigh: 15, restSec: 60, rpe: 8 },
  },
  endurance: {
    compound: { sets: 3, repsLow: 12, repsHigh: 20, restSec: 45, rpe: 7 },
    isolation: { sets: 2, repsLow: 15, repsHigh: 20, restSec: 30, rpe: 8 },
  },
}

const SET_SHIFT: Record<Level, number> = { beginner: -1, intermediate: 0, advanced: 1 }

export function prescriptionFor(goal: Goal, level: Level, mechanics: Mechanics): Prescription {
  const base = { ...BY_GOAL[goal][mechanics] }
  const sets = Math.max(2, Math.min(6, base.sets + SET_SHIFT[level]))
  return { ...base, sets }
}

// Rough time cost of one set plus the rest that follows it, used to fit a day
// into the session length the person gave.
export function slotMinutes(p: Prescription, level: Level): number {
  const setSeconds = level === 'beginner' ? 40 : 35
  const work = (p.sets * setSeconds) / 60
  const rest = ((p.sets - 1) * p.restSec) / 60
  return work + rest
}

export function defaultGoal(profile: Profile): Goal {
  return profile.goal ?? 'fitness'
}

export function defaultLevel(profile: Profile): Level {
  return profile.experience ?? 'beginner'
}
