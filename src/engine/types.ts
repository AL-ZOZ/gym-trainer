import type { Exercise, MuscleId } from '../data/types'
import type { Goal, Profile } from '../data/profile'

export interface Prescription {
  sets: number
  repsLow: number
  repsHigh: number
  restSec: number
  rpe: number
}

export interface Slot {
  exerciseId: string
  sets: number
  repsLow: number
  repsHigh: number
  restSec: number
  rpe: number
}

export interface ProgramDay {
  key: string
  nameEn: string
  nameAr: string
  focus: MuscleId[]
  slots: Slot[]
}

export interface Program {
  id: 'current'
  splitId: string
  goal: Goal
  daysPerWeek: number
  sessionMinutes: number
  days: ProgramDay[]
  avoided: { exerciseId: string; reason: string }[]
  createdAt: string
  version: number
}

export interface Avoided {
  exerciseId: string
  reason: string
}

export type { Exercise }
export type { Profile }
