import type { SessionLog, SetLog } from './session'

export interface HistoryPoint {
  date: string
  sets: number
  bestWeightKg: number
  bestReps: number
  e1rm: number
  volumeKg: number
}

export function bestSet(sets: SetLog[]): SetLog | null {
  let best: SetLog | null = null
  for (const set of sets) {
    if (!set.done) continue
    if (!best) {
      best = set
      continue
    }
    const w = set.weightKg ?? 0
    const bw = best.weightKg ?? 0
    if (w > bw || (w === bw && set.reps > best.reps)) best = set
  }
  return best
}

// Epley estimate: how much the set implies he could lift once.
export function epley(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10
}

export function pointFor(log: SessionLog, exerciseId: string): HistoryPoint | null {
  const entry = log.entries.find((e) => e.exerciseId === exerciseId)
  if (!entry) return null
  const done = entry.sets.filter((s) => s.done)
  if (done.length === 0) return null
  const best = bestSet(done)
  if (!best) return null
  const weight = best.weightKg ?? 0
  return {
    date: log.date,
    sets: done.length,
    bestWeightKg: weight,
    bestReps: best.reps,
    e1rm: epley(weight, best.reps),
    volumeKg: done.reduce((n, s) => n + (s.weightKg ?? 0) * s.reps, 0),
  }
}

export function exerciseHistory(logs: SessionLog[], exerciseId: string): HistoryPoint[] {
  return logs
    .map((log) => pointFor(log, exerciseId))
    .filter((p): p is HistoryPoint => p !== null)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

// Bodyweight work has no load, so reps stand in as the progress measure.
export function metricOf(p: HistoryPoint): number {
  return p.e1rm > 0 ? p.e1rm : p.bestReps
}

export function personalBest(points: HistoryPoint[]): HistoryPoint | null {
  let best: HistoryPoint | null = null
  for (const p of points) {
    if (!best) {
      best = p
      continue
    }
    if (p.bestWeightKg > best.bestWeightKg || (p.bestWeightKg === best.bestWeightKg && p.bestReps > best.bestReps)) {
      best = p
    }
  }
  return best
}

export function totalVolume(points: HistoryPoint[]): number {
  return Math.round(points.reduce((n, p) => n + p.volumeKg, 0))
}

export function trendSinceFirst(points: HistoryPoint[]): number | null {
  if (points.length < 2) return null
  const delta = metricOf(points[points.length - 1]) - metricOf(points[0])
  return Math.round(delta * 10) / 10
}
