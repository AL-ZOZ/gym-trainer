import { ALL_EXERCISES } from '../data/exercises'
import type { Exercise, Level, MuscleId } from '../data/types'
import type { Goal, Profile } from '../data/profile'
import { chooseSplit, type DayTemplate } from './split'
import { avoidedFor, filterExercises } from './injury'
import { defaultGoal, defaultLevel, prescriptionFor, slotMinutes } from './prescription'
import type { Program, ProgramDay, Slot } from './types'

export const WARMUP_MINUTES = 6
export const COOLDOWN_MINUTES = 3
const EN_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
const AR_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز']

const MAX_EXERCISES = 8
const MIN_EXERCISES = 3

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967295
}

export function allowedEquipment(profile: Profile): Set<string> {
  const set = new Set<string>(profile.equipment)
  set.add('bodyweight')
  if (profile.place === 'commercialGym') {
    // A commercial gym has everything; the equipment list is what he uses, not a limit.
    for (const e of ['barbell', 'dumbbell', 'machine', 'cable', 'smith']) set.add(e)
  }
  return set
}

export function candidatesFor(profile: Profile): Exercise[] {
  const equip = allowedEquipment(profile)
  const level = defaultLevel(profile)
  const pool = filterExercises(ALL_EXERCISES, profile.injuries).filter((e) => equip.has(e.equipment))
  if (level === 'beginner') return pool.filter((e) => e.level !== 'advanced')
  return pool
}

function score(ex: Exercise, day: DayTemplate, used: Set<string>, seed: string): number {
  let s = 0
  for (const m of ex.primary) if (day.focus.includes(m)) s += 3
  for (const m of ex.secondary) if (day.focus.includes(m)) s += 1
  if (ex.mechanics === 'compound') s += 1.5
  if (used.has(ex.id)) s -= 2
  s += hash(seed + ex.id) * 0.5
  return s
}

export function estimateProgramMinutes(day: ProgramDay, level: Level = 'intermediate'): number {
  const work = day.slots.reduce((sum, s) => sum + slotMinutes(s, level), 0)
  return Math.round(WARMUP_MINUTES + COOLDOWN_MINUTES + work)
}

function buildDay(
  day: DayTemplate,
  pool: Exercise[],
  profile: Profile,
  used: Set<string>,
): ProgramDay {
  const goal = defaultGoal(profile)
  const level = defaultLevel(profile)
  const budget = Math.max(20, profile.sessionMinutes ?? 60)
  const seed = day.key
  const ranked = [...pool].sort((a, b) => score(b, day, used, seed) - score(a, day, used, seed))

  const slots: Slot[] = []
  let minutes = WARMUP_MINUTES + COOLDOWN_MINUTES
  for (const ex of ranked) {
    if (slots.length >= MAX_EXERCISES) break
    const p = prescriptionFor(goal, level, ex.mechanics)
    const cost = slotMinutes(p, level)
    if (slots.length >= MIN_EXERCISES && minutes + cost > budget) continue
    if (slots.some((s) => s.exerciseId === ex.id)) continue
    slots.push({ exerciseId: ex.id, ...p })
    minutes += cost
  }

  const byId = (id: string) => pool.find((e) => e.id === id)
  const primaryOf = (list: Slot[]) =>
    new Set(list.flatMap((s) => byId(s.exerciseId)?.primary ?? []))
  const reachable = new Set(pool.flatMap((e) => e.primary))
  const covered = (list: Slot[]) => {
    const have = primaryOf(list)
    return day.focus.every((m) => !reachable.has(m) || have.has(m))
  }

  // Trim inside the time budget first, then guarantee coverage.
  let total = slots.reduce((sum, s) => sum + slotMinutes(s, level), 0) + WARMUP_MINUTES + COOLDOWN_MINUTES
  while (total > budget && slots.length > MIN_EXERCISES) {
    let victim = -1
    for (let i = slots.length - 1; i >= 0; i -= 1) {
      if (byId(slots[i].exerciseId)?.mechanics !== 'isolation') continue
      if (!covered(slots.filter((_, idx) => idx !== i))) continue
      victim = i
      break
    }
    if (victim < 0) break
    total -= slotMinutes(slots[victim], level)
    slots.splice(victim, 1)
  }

  // Time is a hard constraint: if the day still runs long, drop the weakest slots.
  while (total > budget && slots.length > MIN_EXERCISES) {
    const weakest = slots
      .map((s, i) => ({ i, s, ex: byId(s.exerciseId) }))
      .sort((a, b) => (a.ex?.mechanics === 'compound' ? 1 : 0) - (b.ex?.mechanics === 'compound' ? 1 : 0))[0]
    if (!weakest) break
    total -= slotMinutes(slots[weakest.i], level)
    slots.splice(weakest.i, 1)
  }

  // Coverage pass: every muscle the day is built around must appear as a primary
  // mover at least once, otherwise the day name lies about what it trains.
  for (const muscle of day.focus) {
    if (!reachable.has(muscle)) continue
    if (primaryOf(slots).has(muscle)) continue
    const replacement = ranked.find(
      (e) => e.primary.includes(muscle) && !slots.some((s) => s.exerciseId === e.id),
    )
    if (!replacement) continue
    const slot: Slot = { exerciseId: replacement.id, ...prescriptionFor(goal, level, replacement.mechanics) }
    const cost = slotMinutes(slot, level)
    if (slots.length < MAX_EXERCISES && total + cost <= budget) {
      slots.push(slot)
      total += cost
      continue
    }
    // Replace the weakest slot that is not the only source of a focus muscle.
    const nowCovered = primaryOf(slots)
    const spare = slots
      .map((s, i) => ({ i, s }))
      .filter(({ i }) => {
        const after = primaryOf(slots.filter((_, idx) => idx !== i))
        return [...nowCovered].every((m) => !day.focus.includes(m) || after.has(m))
      })
      .sort((a, b) => {
        const ea = byId(a.s.exerciseId)
        const eb = byId(b.s.exerciseId)
        return (ea ? score(ea, day, used, seed) : 0) - (eb ? score(eb, day, used, seed) : 0)
      })[0]
    if (spare) slots[spare.i] = slot
  }

  // Every training day ends with direct core work unless the day is a push day,
  // where the time is better spent on pressing volume. Core replaces the weakest
  // slot that is not carrying the day's coverage, so the session stays in budget.
  const hasCore = slots.some((s) => byId(s.exerciseId)?.category === 'core')
  if (!hasCore && !day.key.startsWith('push')) {
    const corePick = ranked.find(
      (e) => e.category === 'core' && !slots.some((s) => s.exerciseId === e.id),
    )
    if (corePick) {
      const coreSlot: Slot = { exerciseId: corePick.id, ...prescriptionFor(goal, level, corePick.mechanics) }
      const nowCovered = primaryOf(slots)
      const spare = slots
        .map((s, i) => ({ i, s }))
        .filter(({ i }) => {
          const after = primaryOf(slots.filter((_, idx) => idx !== i))
          return [...nowCovered].every((m) => !day.focus.includes(m) || after.has(m))
        })
        .sort((a, b) => {
          const ea = byId(a.s.exerciseId)
          const eb = byId(b.s.exerciseId)
          return (ea ? score(ea, day, used, seed) : 0) - (eb ? score(eb, day, used, seed) : 0)
        })[0]
      if (spare) {
        total -= slotMinutes(slots[spare.i], level)
        slots[spare.i] = coreSlot
        total += slotMinutes(coreSlot, level)
      } else if (slots.length < MAX_EXERCISES && total + slotMinutes(coreSlot, level) <= budget) {
        slots.push(coreSlot)
      }
    }
  }

  for (const s of slots) used.add(s.exerciseId)
  return { key: day.key, nameEn: day.nameEn, nameAr: day.nameAr, focus: day.focus, slots }
}

function stripLetter(name: string): string {
  const parts = name.trim().split(' ')
  const last = parts[parts.length - 1]
  if (parts.length > 1 && last.length === 1 && /[A-Za-zأ-ي]/.test(last)) {
    return parts.slice(0, -1).join(' ')
  }
  return name
}

// A week can run the same template twice (upper/lower twice a week). Two days
// that share a key are indistinguishable to the session log, the swap action and
// the saved draft, so a repeated template gets its own key and letter: the two
// upper days become upper-1 "Upper body A" and upper-2 "Upper body B".
export function normalizeProgramDays<T extends { key: string; nameEn: string; nameAr: string }>(
  days: T[],
): T[] {
  const groups = new Map<string, number[]>()
  days.forEach((day, index) => {
    const base = day.key.replace(/-\d+$/, '')
    groups.set(base, [...(groups.get(base) ?? []), index])
  })
  const out = days.map((day) => ({ ...day }))
  for (const [base, indexes] of groups) {
    if (indexes.length < 2) continue
    indexes.forEach((index, n) => {
      const day = out[index]
      day.key = `${base}-${n + 1}`
      day.nameEn = `${stripLetter(day.nameEn)} ${EN_LETTERS[n] ?? n + 1}`
      day.nameAr = `${stripLetter(day.nameAr)} ${AR_LETTERS[n] ?? n + 1}`
    })
  }
  return out
}

export function normalizeProgram(program: Program): Program {
  return { ...program, days: normalizeProgramDays(program.days) }
}

export function buildProgram(profile: Profile, now = new Date()): Program {
  const days = profile.daysPerWeek ?? 3
  const split = chooseSplit(days)
  const pool = candidatesFor(profile)
  const used = new Set<string>()
  const programDays = normalizeProgramDays(split.days).map((d) => buildDay(d, pool, profile, used))
  return {
    id: 'current',
    splitId: split.id,
    goal: defaultGoal(profile),
    daysPerWeek: days,
    sessionMinutes: profile.sessionMinutes ?? 60,
    days: programDays,
    avoided: avoidedFor(profile.injuries),
    createdAt: now.toISOString(),
    version: 1,
  }
}

// Which day of the program today is. Weekday-based so the plan is stable across
// reloads: training days are the first N weekdays of the week, rest days repeat
// the last training day's label as a rest hint.
export function dayIndexFor(date: Date, daysPerWeek: number): number {
  const n = Math.max(1, Math.min(7, daysPerWeek))
  const weekday = date.getDay() // 0 = Sunday
  const slots = [0, 1, 3, 5, 2, 4, 6] // Sun, Mon, Wed, Fri, Tue, Thu, Sat
  const position = slots.indexOf(weekday)
  if (position < 0 || position >= n) return -1
  return position
}

export function musclesTrained(day: ProgramDay, pool: Exercise[] = ALL_EXERCISES): MuscleId[] {
  const out = new Set<MuscleId>()
  for (const s of day.slots) {
    const ex = pool.find((e) => e.id === s.exerciseId)
    if (!ex) continue
    for (const m of ex.primary) out.add(m)
  }
  return [...out]
}

// Alternatives for a swap: same muscles, available equipment, not already in the
// day, and never one the injury rules removed.
export function alternativesFor(
  profile: Profile,
  day: ProgramDay,
  exerciseId: string,
  limit = 6,
): Exercise[] {
  const pool = candidatesFor(profile)
  const current = pool.find((e) => e.id === exerciseId)
  if (!current) return []
  const inDay = new Set(day.slots.map((s) => s.exerciseId))
  return pool
    .filter((e) => e.id !== exerciseId && !inDay.has(e.id))
    .map((e) => {
      let overlap = 0
      for (const m of e.primary) if (current.primary.includes(m)) overlap += 2
      for (const m of current.secondary) if (e.primary.includes(m)) overlap += 1
      for (const m of e.secondary) if (current.primary.includes(m)) overlap += 1
      if (e.mechanics === current.mechanics) overlap += 0.5
      if (e.category === current.category) overlap += 0.5
      return { e, overlap }
    })
    .filter((x) => x.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, limit)
    .map((x) => x.e)
}

export function swapSlot(
  program: Program,
  dayKey: string,
  slotIndex: number,
  replacement: Exercise,
  level: Level,
  goal: Goal,
): Program {
  return {
    ...program,
    days: program.days.map((d) =>
      d.key !== dayKey
        ? d
        : {
            ...d,
            slots: d.slots.map((slot, i) =>
              i !== slotIndex
                ? slot
                : { exerciseId: replacement.id, ...prescriptionFor(goal, level, replacement.mechanics) },
            ),
          },
    ),
  }
}

// Editing a day by hand. The generated plan is a starting point, not a cage: he
// can drop an exercise he does not like, add one he does, and change the sets.
export function removeSlot(program: Program, dayKey: string, slotIndex: number): Program {
  return {
    ...program,
    days: program.days.map((d) =>
      d.key !== dayKey ? d : { ...d, slots: d.slots.filter((_, i) => i !== slotIndex) },
    ),
  }
}

export function insertSlot(
  program: Program,
  dayKey: string,
  exercise: Exercise,
  level: Level,
  goal: Goal,
  at = -1,
): Program {
  return {
    ...program,
    days: program.days.map((d) => {
      if (d.key !== dayKey) return d
      const slot: Slot = { exerciseId: exercise.id, ...prescriptionFor(goal, level, exercise.mechanics) }
      const slots = [...d.slots]
      const index = at < 0 || at > slots.length ? slots.length : at
      slots.splice(index, 0, slot)
      return { ...d, slots }
    }),
  }
}

export function setSlotSets(program: Program, dayKey: string, slotIndex: number, sets: number): Program {
  const clamped = Math.max(1, Math.min(8, Math.round(sets)))
  return {
    ...program,
    days: program.days.map((d) =>
      d.key !== dayKey
        ? d
        : {
            ...d,
            slots: d.slots.map((slot, i) => (i === slotIndex ? { ...slot, sets: clamped } : slot)),
          },
    ),
  }
}

// What he can still add to this day: available equipment, nothing his notes
// rule out, nothing already in the day, best match for the day's focus first.
export function dayCandidates(profile: Profile, day: ProgramDay, limit = 10): Exercise[] {
  const inDay = new Set(day.slots.map((s) => s.exerciseId))
  return candidatesFor(profile)
    .filter((e) => !inDay.has(e.id))
    .map((e) => {
      let s = 0
      for (const m of e.primary) if (day.focus.includes(m)) s += 3
      for (const m of e.secondary) if (day.focus.includes(m)) s += 1
      if (e.mechanics === 'compound') s += 1
      return { e, s }
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.e)
}

export function moveSlot(program: Program, dayKey: string, from: number, to: number): Program {
  return {
    ...program,
    days: program.days.map((d) => {
      if (d.key !== dayKey) return d
      if (from === to) return d
      if (from < 0 || to < 0 || from >= d.slots.length || to >= d.slots.length) return d
      const slots = [...d.slots]
      const [moved] = slots.splice(from, 1)
      slots.splice(to, 0, moved)
      return { ...d, slots }
    }),
  }
}

// Shift the whole rep window: a man who wants 8-12 instead of 6-10 taps twice,
// and both ends move together so the range never inverts.
export function setSlotReps(program: Program, dayKey: string, slotIndex: number, delta: number): Program {
  const clamp = (n: number) => Math.max(1, Math.min(30, Math.round(n)))
  return {
    ...program,
    days: program.days.map((d) =>
      d.key !== dayKey
        ? d
        : {
            ...d,
            slots: d.slots.map((slot, i) => {
              if (i !== slotIndex) return slot
              const low = clamp(slot.repsLow + delta)
              const high = clamp(slot.repsHigh + delta)
              return { ...slot, repsLow: Math.min(low, high), repsHigh: Math.max(low, high) }
            }),
          },
    ),
  }
}

// Rest is the number a session actually feels, so it is his to set: quarter
// minutes, floored at 15 seconds and capped at five minutes, which covers
// everything from a superset to a heavy single.
export function setSlotRest(program: Program, dayKey: string, slotIndex: number, sec: number): Program {
  const restSec = Math.max(15, Math.min(300, Math.round(sec / 15) * 15))
  return {
    ...program,
    days: program.days.map((d) =>
      d.key !== dayKey
        ? d
        : {
            ...d,
            slots: d.slots.map((slot, i) => (i === slotIndex ? { ...slot, restSec } : slot)),
          },
    ),
  }
}

// The session timer counts down in minutes and seconds, so anything that shows
// a rest length uses the same shape instead of a raw second count.
export function clockText(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
