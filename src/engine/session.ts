import type { ProgramDay, Slot } from './types'

export interface SetLog {
  reps: number
  weightKg: number | null
  done: boolean
}

export interface EntryLog {
  exerciseId: string
  sets: SetLog[]
}

export interface SessionLog {
  id: string
  date: string
  programDayKey: string
  entries: EntryLog[]
  minutes: number
  volumeKg: number
}

export interface SessionDraft {
  dayKey: string
  startedAt: number
  updatedAt: number
  entries: EntryLog[]
}

// A draft is only worth offering back while it is recent and actually has
// something logged in it; an empty or stale one is noise.
const DRAFT_TTL_MS = 12 * 60 * 60 * 1000

export function draftSets(draft: SessionDraft): number {
  return draft.entries.reduce((n, entry) => n + doneSets(entry), 0)
}

export function draftApplies(draft: SessionDraft | null, dayKey: string, now: number): boolean {
  if (!draft || draft.dayKey !== dayKey) return false
  if (now - draft.updatedAt > DRAFT_TTL_MS) return false
  return draftSets(draft) > 0
}

export function startSession(day: ProgramDay): EntryLog[] {
  return day.slots.map((slot) => ({
    exerciseId: slot.exerciseId,
    sets: Array.from({ length: slot.sets }, () => ({ reps: 0, weightKg: null, done: false })),
  }))
}

export function doneSets(entry: EntryLog): number {
  return entry.sets.filter((s) => s.done).length
}

export function sessionVolumeKg(entries: EntryLog[]): number {
  let total = 0
  for (const entry of entries) {
    for (const set of entry.sets) {
      if (!set.done || !set.weightKg) continue
      total += set.reps * set.weightKg
    }
  }
  return Math.round(total)
}

export function completedEntries(entries: EntryLog[]): EntryLog[] {
  return entries
    .filter((e) => doneSets(e) > 0)
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
}

export function finishSession(
  dayKey: string,
  entries: EntryLog[],
  minutes: number,
  now = new Date(),
): SessionLog {
  const kept = completedEntries(entries)
  return {
    id: `log-${now.getTime()}`,
    date: now.toISOString(),
    programDayKey: dayKey,
    entries: kept,
    minutes: Math.max(0, Math.round(minutes)),
    volumeKg: sessionVolumeKg(kept),
  }
}

export function previousFor(logs: SessionLog[], exerciseId: string): SetLog[] | null {
  for (const log of [...logs].sort((a, b) => (a.date < b.date ? 1 : -1))) {
    const entry = log.entries.find((e) => e.exerciseId === exerciseId)
    if (entry && entry.sets.some((s) => s.done)) return entry.sets.filter((s) => s.done)
  }
  return null
}

export interface Suggestion {
  text: 'addLoad' | 'addRep' | 'first' | 'hold'
  reps: number
  weightKg: number | null
}

// Turns the last logged session into the next prescription: hold the weight and
// add a rep until the top of the range is reached on every set, then add load.
export function suggestNext(slot: Slot, previous: SetLog[] | null): Suggestion {
  if (!previous || previous.length === 0) {
    return { text: 'first', reps: slot.repsLow, weightKg: null }
  }
  const top = Math.max(...previous.map((s) => s.reps))
  const weight = previous.map((s) => s.weightKg ?? 0).reduce((a, b) => Math.max(a, b), 0)
  const allTop = previous.every((s) => s.reps >= slot.repsHigh)
  if (allTop) {
    return { text: 'addLoad', reps: slot.repsLow, weightKg: weight > 0 ? weight + 2.5 : null }
  }
  return { text: 'addRep', reps: Math.min(slot.repsHigh, top + 1), weightKg: weight > 0 ? weight : null }
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const m = Math.floor(total / 60)
  const sec = total % 60
  return `${m}:${sec.toString().padStart(2, '0')}`
}

export function historyLine(sets: SetLog[]): string {
  return sets.map((s) => (s.weightKg ? `${s.weightKg}×${s.reps}` : `${s.reps}`)).join(' · ')
}
