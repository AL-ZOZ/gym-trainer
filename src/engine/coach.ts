import { ALL_EXERCISES, EXERCISE_BY_ID } from '../data/exercises'
import type { Profile } from '../data/profile'
import type { Category, Exercise, MuscleId } from '../data/types'
import { avoidedFor } from './injury'
import { exerciseHistory, personalBest, trendSinceFirst } from './history'
import { dayIndexFor, estimateProgramMinutes } from './plan'
import type { SessionLog } from './session'
import type { Program } from './types'
import { weeklyVolume } from './volume'

// The coach answers from the plan, the log and the exercise library only.
// No model, no network: every sentence it can say is traceable to data the app
// already holds, which is what keeps it honest on a phone with no budget.
export type CoachIntent =
  | 'today'
  | 'volume'
  | 'progress'
  | 'stall'
  | 'exercise'
  | 'bodypart'
  | 'pain'
  | 'fallback'

export interface LiftProgress {
  exerciseId: string
  bestWeightKg: number
  bestReps: number
  sessions: number
  delta: number | null
}

export interface CoachContext {
  profile: Profile
  program: Program | null
  logs: SessionLog[]
  today: Date
}

export interface CoachAnswer {
  intent: CoachIntent
  rest?: boolean
  dayKey?: string
  exerciseCount?: number
  minutes?: number
  muscles?: Array<{ muscle: MuscleId; sets: number }>
  lifts?: LiftProgress[]
  stalled?: string[]
  exerciseId?: string
  category?: Category
  planExercises?: string[]
  dayKeys?: string[]
  sets?: number
  libraryExercises?: string[]
  avoid?: string[]
}

const WORDS = {
  today: ['النهاردة', 'اليوم', 'أتمرن', 'اتمرن', 'تمرين النهاردة', 'today', 'train', 'workout'],
  volume: ['حجم', 'مجموعة', 'مجموعات', 'كام', 'volume', 'sets'],
  progress: ['تقدمي', 'تقدم', 'أرقامي', 'أوزاني', 'progress', 'numbers', 'moving', 'lift', 'pr'],
  stall: ['مفيش تحسن', 'ثابت', 'واقف', 'stall', 'stuck', 'plateau', 'nothing is improving', 'not improving', 'no progress'],
  exercise: ['إزاي', 'ازاي', 'شكل', 'how do i', 'form', 'technique'],
}

function hasAny(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w))
}

// Body parts in the person's own words, mapped onto the library's categories.
const BODY: Array<{ category: Category; words: string[] }> = [
  { category: 'chest', words: ['صدر', 'الصدر', 'chest', 'pecs'] },
  { category: 'back', words: ['ضهر', 'ظهر', 'الضهر', 'الظهر', 'lats', 'back'] },
  { category: 'shoulders', words: ['كتف', 'أكتاف', 'اكتاف', 'shoulder', 'delts'] },
  { category: 'arms', words: ['دراع', 'ذراع', 'بايسيبس', 'تراي', 'biceps', 'triceps', 'arms'] },
  { category: 'core', words: ['بطن', 'abs', 'core'] },
  { category: 'legs', words: ['رجل', 'أرجل', 'ارجل', 'legs'] },
]

const PAIN_WORDS = [
  'وجع',
  'بيوجعني',
  'بتوجعني',
  'ألم',
  'الم',
  'مؤلم',
  'مصاب',
  'إصابة',
  'اصابة',
  'pain',
  'hurts',
  'hurt',
  'injur',
]

export function bodyCategoryIn(question: string): Category | null {
  const q = question.toLowerCase()
  let best: { category: Category; score: number } | null = null
  for (const group of BODY) {
    for (const word of group.words) {
      if (q.includes(word) && (!best || word.length > best.score)) {
        best = { category: group.category, score: word.length }
      }
    }
  }
  return best?.category ?? null
}

// Every muscle a category is a primary mover for, so weekly sets for "chest"
// means the chest muscles, not the triceps work that comes along with them.
export function musclesForCategory(category: Category): MuscleId[] {
  const out = new Set<MuscleId>()
  for (const exercise of ALL_EXERCISES) {
    if (exercise.category !== category) continue
    for (const muscle of exercise.primary) out.add(muscle)
  }
  return [...out]
}

export function findExerciseInQuestion(question: string): Exercise | null {
  const q = question.trim().toLowerCase()
  if (q.length < 3) return null
  let best: { exercise: Exercise; score: number } | null = null
  for (const e of ALL_EXERCISES) {
    for (const name of [e.nameAr, e.nameEn]) {
      const n = name.toLowerCase()
      if (n.length > 3 && q.includes(n) && (!best || n.length > best.score)) {
        best = { exercise: e, score: n.length }
      }
    }
  }
  return best?.exercise ?? null
}

export function liftsFor(logs: SessionLog[]): LiftProgress[] {
  const ids = new Set<string>()
  for (const log of logs) for (const entry of log.entries) ids.add(entry.exerciseId)
  const out: LiftProgress[] = []
  for (const id of ids) {
    const points = exerciseHistory(logs, id)
    const best = personalBest(points)
    if (!best || points.length === 0) continue
    out.push({
      exerciseId: id,
      bestWeightKg: best.bestWeightKg,
      bestReps: best.bestReps,
      sessions: points.length,
      delta: trendSinceFirst(points),
    })
  }
  return out.sort((a, b) => b.sessions - a.sessions)
}

// Two sessions at the same top set means the double progression stalled.
export function stalledLifts(logs: SessionLog[]): string[] {
  const ids = new Set<string>()
  for (const log of logs) for (const entry of log.entries) ids.add(entry.exerciseId)
  const out: string[] = []
  for (const id of ids) {
    const points = exerciseHistory(logs, id)
    if (points.length < 2) continue
    const last = points[points.length - 1]
    const prev = points[points.length - 2]
    if (last.bestWeightKg === prev.bestWeightKg && last.bestReps <= prev.bestReps) out.push(id)
  }
  return out
}

export function coachAnswer(question: string, ctx: CoachContext): CoachAnswer {
  const q = question.toLowerCase()
  const exercise = findExerciseInQuestion(question)
  if (exercise && (hasAny(q, WORDS.exercise) || q.trim().length <= exercise.nameAr.length + 2)) {
    return { intent: 'exercise', exerciseId: exercise.id }
  }
  if (hasAny(q, PAIN_WORDS)) {
    const painCategory = bodyCategoryIn(question)
    return {
      intent: 'pain',
      category: painCategory ?? undefined,
      avoid: avoidedFor(question)
        .map((a) => a.exerciseId)
        .filter((id) => Boolean(EXERCISE_BY_ID[id])),
    }
  }
  if (hasAny(q, WORDS.stall)) {
    return { intent: 'stall', stalled: stalledLifts(ctx.logs) }
  }
  if (hasAny(q, WORDS.volume)) {
    return { intent: 'volume', muscles: weeklyVolume(ctx.program ?? { days: [] } as unknown as Program) }
  }
  if (hasAny(q, WORDS.progress)) {
    return { intent: 'progress', lifts: liftsFor(ctx.logs).slice(0, 5) }
  }
  const category = bodyCategoryIn(question)
  if (category) {
    const program = ctx.program
    const planExercises: string[] = []
    const dayKeys = new Set<string>()
    for (const day of program?.days ?? []) {
      for (const slot of day.slots) {
        const ex = EXERCISE_BY_ID[slot.exerciseId]
        if (!ex || ex.category !== category) continue
        if (planExercises.includes(ex.id)) continue
        planExercises.push(ex.id)
        dayKeys.add(day.key)
      }
    }
    const muscles = new Set(musclesForCategory(category))
    const sets = weeklyVolume(program ?? ({ days: [] } as unknown as Program))
      .filter((v) => muscles.has(v.muscle))
      .reduce((sum, v) => sum + v.sets, 0)
    const libraryExercises = ALL_EXERCISES.filter(
      (e) => e.category === category && !planExercises.includes(e.id),
    )
      .slice(0, 4)
      .map((e) => e.id)
    return {
      intent: 'bodypart',
      category,
      planExercises: planExercises.slice(0, 5),
      dayKeys: [...dayKeys],
      sets: Math.round(sets * 10) / 10,
      libraryExercises,
    }
  }
  if (hasAny(q, WORDS.today) || q.trim() === '') {
    const program = ctx.program
    if (!program || program.days.length === 0) return { intent: 'today', exerciseCount: 0 }
    const index = dayIndexFor(ctx.today, program.daysPerWeek)
    if (index < 0) return { intent: 'today', rest: true, exerciseCount: 0 }
    const day = program.days[index % program.days.length]
    return {
      intent: 'today',
      dayKey: day.key,
      exerciseCount: day.slots.length,
      minutes: estimateProgramMinutes(day, ctx.profile.experience ?? undefined),
    }
  }
  if (exercise) return { intent: 'exercise', exerciseId: exercise.id }
  return { intent: 'fallback' }
}

export function exerciseNames(ids: string[]): string[] {
  return ids.map((id) => EXERCISE_BY_ID[id]?.nameEn ?? id)
}
