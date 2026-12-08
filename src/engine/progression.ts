import type { Slot } from './types'

export interface LoggedSet {
  reps: number
  weightKg?: number
}

export interface WeekPlan {
  week: number
  deload: boolean
  setShift: number
  repShift: number
}

// Double progression with a deload every fifth week: add reps inside the range
// first, then add load and drop back to the bottom of the range.
export const DELOAD_EVERY = 5

export function weekPlan(week: number): WeekPlan {
  const w = Math.max(1, Math.round(week))
  const deload = w % DELOAD_EVERY === 0
  return { week: w, deload, setShift: deload ? -1 : 0, repShift: 0 }
}

export function applyWeek(slot: Slot, week: number): Slot {
  const p = weekPlan(week)
  return {
    ...slot,
    sets: Math.max(2, slot.sets + p.setShift),
    repsLow: slot.repsLow + p.repShift,
    repsHigh: slot.repsHigh + p.repShift,
    rpe: p.deload ? Math.max(5, slot.rpe - 2) : slot.rpe,
  }
}

export interface NextTarget {
  targetReps: number
  addLoad: boolean
  note: 'addLoad' | 'addRep' | 'hold'
}

export function nextTarget(slot: Slot, logged: LoggedSet[]): NextTarget {
  if (logged.length === 0) {
    return { targetReps: slot.repsLow, addLoad: false, note: 'hold' }
  }
  const allTop = logged.every((s) => s.reps >= slot.repsHigh)
  if (allTop) {
    return { targetReps: slot.repsLow, addLoad: true, note: 'addLoad' }
  }
  const minReps = Math.min(...logged.map((s) => s.reps))
  const targetReps = Math.min(slot.repsHigh, Math.max(slot.repsLow, minReps + 1))
  return { targetReps, addLoad: false, note: 'addRep' }
}

export function estimatedLoadStep(exerciseId: string): number {
  // 2.5 kg for barbell work, 2 kg for dumbbell and machine stacks, 1 step for bodyweight.
  if (exerciseId.includes('barbell') || exerciseId.includes('deadlift') || exerciseId.includes('squat')) return 2.5
  if (exerciseId.includes('dumbbell')) return 2
  if (exerciseId.includes('bodyweight') || exerciseId.includes('pull-up') || exerciseId.includes('push-up')) return 0
  return 2
}
