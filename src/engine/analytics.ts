import { EXERCISE_BY_ID } from '../data/exercises'
import { exerciseHistory, trendSinceFirst } from './history'
import type { MuscleId } from '../data/types'
import type { SessionLog } from './session'

// Progress over time, read off the session logs he already has. Nothing here
// needs a new field in the database: sessions carry their own date, minutes,
// volume and sets.

export interface WeekPoint {
  start: string
  sessions: number
  sets: number
  volumeKg: number
  minutes: number
}

export interface Totals {
  sessions: number
  sets: number
  volumeKg: number
  minutes: number
}

const DAY_MS = 24 * 60 * 60 * 1000

export function weekStart(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = (d.getDay() + 6) % 7 // Monday first
  return new Date(d.getTime() - day * DAY_MS)
}

const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function doneSets(log: SessionLog): number {
  return log.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)
}

// Oldest week first, so a chart can draw it left to right.
export function weeklySeries(logs: SessionLog[], weeks = 8, now = new Date()): WeekPoint[] {
  const thisWeek = weekStart(now)
  const points: WeekPoint[] = []
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = new Date(thisWeek.getTime() - i * 7 * DAY_MS)
    points.push({ start: dayKey(start), sessions: 0, sets: 0, volumeKg: 0, minutes: 0 })
  }
  const index = new Map(points.map((p, i) => [p.start, i]))
  for (const log of logs) {
    const when = new Date(log.date)
    if (Number.isNaN(when.getTime())) continue
    const at = index.get(dayKey(weekStart(when)))
    if (at === undefined) continue
    const p = points[at]
    p.sessions += 1
    p.sets += doneSets(log)
    p.volumeKg += log.volumeKg
    p.minutes += log.minutes
  }
  return points
}

// Consecutive weeks with at least one session, counting back from the current
// week. A week that is still running does not break the run.
export function weekStreak(series: WeekPoint[]): number {
  let n = 0
  for (let i = series.length - 1; i >= 0; i -= 1) {
    const p = series[i]
    if (p.sessions > 0) n += 1
    else if (i === series.length - 1) continue
    else break
  }
  return n
}

export function adherence(series: WeekPoint[], daysPerWeek: number): { done: number; planned: number } {
  const done = series.reduce((n, p) => n + p.sessions, 0)
  return { done, planned: Math.max(0, Math.round(daysPerWeek)) * series.length }
}

export function totals(logs: SessionLog[]): Totals {
  return logs.reduce<Totals>(
    (acc, log) => ({
      sessions: acc.sessions + 1,
      sets: acc.sets + doneSets(log),
      volumeKg: acc.volumeKg + log.volumeKg,
      minutes: acc.minutes + log.minutes,
    }),
    { sessions: 0, sets: 0, volumeKg: 0, minutes: 0 },
  )
}

export interface MuscleSets {
  muscle: MuscleId
  sets: number
}

// Sets per muscle over the last few weeks, so a plan that quietly stopped
// training something shows up as a short bar.
export function setsByMuscle(logs: SessionLog[], weeks = 4, now = new Date()): MuscleSets[] {
  const from = new Date(weekStart(now).getTime() - (weeks - 1) * 7 * DAY_MS)
  const counts = new Map<MuscleId, number>()
  for (const log of logs) {
    const when = new Date(log.date)
    if (Number.isNaN(when.getTime()) || when < from) continue
    for (const entry of log.entries) {
      const exercise = EXERCISE_BY_ID[entry.exerciseId]
      if (!exercise) continue
      const sets = entry.sets.filter((s) => s.done).length
      if (sets === 0) continue
      for (const m of exercise.primary) counts.set(m, (counts.get(m) ?? 0) + sets)
    }
  }
  return [...counts.entries()]
    .map(([muscle, sets]) => ({ muscle, sets }))
    .sort((a, b) => b.sets - a.sets)
}

export function recentSessions(logs: SessionLog[], limit = 5): SessionLog[] {
  return [...logs].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, limit)
}

export type Measure = 'load' | 'reps' | 'time'

export interface TrainedExercise {
  exerciseId: string
  sessions: number
  lastDate: string
  bestWeightKg: number
  bestReps: number
  // A plank is seconds, a push-up is reps, a bench press is kilos on the bar.
  // Showing "60×8" for a hold is wrong no matter how small the number is.
  measure: Measure
  delta: number | null
}

// The exercises he actually keeps doing, so the progress screen can lead into
// one exercise's own history instead of stopping at the totals.
export function trainedExercises(logs: SessionLog[], limit = 6): TrainedExercise[] {
  const ids = new Set<string>()
  for (const log of logs) for (const entry of log.entries) ids.add(entry.exerciseId)
  const rows: TrainedExercise[] = []
  for (const id of ids) {
    const points = exerciseHistory(logs, id)
    if (points.length === 0) continue
    const best = points.reduce((a, p) => (p.bestWeightKg > a.bestWeightKg ? p : a), points[0])
    const exercise = EXERCISE_BY_ID[id]
    const measure: Measure = exercise?.timed ? 'time' : best.bestWeightKg > 0 ? 'load' : 'reps'
    rows.push({
      exerciseId: id,
      sessions: points.length,
      lastDate: points[points.length - 1].date,
      bestWeightKg: best.bestWeightKg,
      bestReps: best.bestReps,
      measure,
      delta: trendSinceFirst(points),
    })
  }
  return rows
    .sort((a, b) => b.sessions - a.sessions || (a.lastDate < b.lastDate ? 1 : -1))
    .slice(0, Math.max(1, limit))
}
