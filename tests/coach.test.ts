import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { coachAnswer, findExerciseInQuestion, liftsFor, stalledLifts } from '../src/engine/coach'
import { EMPTY_PROFILE } from '../src/data/profile'
import type { Profile } from '../src/data/profile'
import type { Program } from '../src/engine/types'
import type { SessionLog } from '../src/engine/session'

const profile: Profile = { ...EMPTY_PROFILE, experience: 'intermediate' }

const slot = (exerciseId: string) => ({ exerciseId, sets: 3, repsLow: 8, repsHigh: 12, restSec: 90, rpe: 8 })

const program: Program = {
  id: 'current',
  splitId: 'upper-lower',
  goal: 'hypertrophy',
  daysPerWeek: 2,
  sessionMinutes: 60,
  days: [
    { key: 'upper-a', nameEn: 'Upper A', nameAr: 'علوي أ', focus: ['pec_major'], slots: [slot('barbell-bench-press'), slot('barbell-row')] },
    { key: 'lower-a', nameEn: 'Lower A', nameAr: 'سفلي أ', focus: ['quads'], slots: [slot('back-squat')] },
  ],
  avoided: [],
  createdAt: '2026-12-01T00:00:00.000Z',
  version: 1,
}

const log = (date: string, exerciseId: string, sets: Array<[number, number]>): SessionLog => ({
  id: `log-${date}`,
  date,
  programDayKey: 'upper-a',
  minutes: 45,
  volumeKg: 0,
  entries: [{ exerciseId, sets: sets.map(([reps, weightKg]) => ({ reps, weightKg, done: true })) }],
})

const logs = [
  log('2026-12-01T10:00:00.000Z', 'barbell-bench-press', [[10, 60], [10, 60]]),
  log('2026-12-08T10:00:00.000Z', 'barbell-bench-press', [[10, 60], [10, 60]]),
  log('2026-12-08T10:00:00.000Z', 'barbell-row', [[8, 50]]),
]

describe('coach routing', () => {
  it('answers what to train today from the plan', () => {
    const a = coachAnswer('أتمرن إيه النهاردة؟', { profile, program, logs, today: new Date('2026-12-07T10:00:00.000Z') })
    expect(a.intent).toBe('today')
    expect(['upper-a', 'lower-a']).toContain(a.dayKey)
    expect(a.exerciseCount).toBeGreaterThan(0)
    expect(a.minutes).toBeGreaterThan(0)
  })

  it('says it is a rest day on a day the plan does not train', () => {
    const a = coachAnswer('أتمرن إيه النهاردة؟', { profile, program, logs, today: new Date('2026-12-09T10:00:00.000Z') })
    expect(a.intent).toBe('today')
    expect(a.rest).toBe(true)
    expect(a.exerciseCount).toBe(0)
  })

  it('says there is nothing planned when there is no program', () => {
    const a = coachAnswer('what should I train today', { profile, program: null, logs, today: new Date() })
    expect(a.intent).toBe('today')
    expect(a.exerciseCount).toBe(0)
  })

  it('reports weekly volume per muscle', () => {
    const a = coachAnswer('كام مجموعة في الأسبوع؟', { profile, program, logs, today: new Date() })
    expect(a.intent).toBe('volume')
    const chest = a.muscles?.find((m) => m.muscle === 'pec_major')
    expect(chest?.sets).toBeGreaterThan(0)
  })

  it('lists the lifts he has logged for progress', () => {
    const a = coachAnswer('أرقامي اتقدمت؟', { profile, program, logs, today: new Date() })
    expect(a.intent).toBe('progress')
    expect(a.lifts?.[0]?.exerciseId).toBe('barbell-bench-press')
    expect(a.lifts?.[0]?.bestWeightKg).toBe(60)
  })

  it('finds a stalled lift', () => {
    const a = coachAnswer('مفيش تحسن في البنش', { profile, program, logs, today: new Date() })
    expect(a.intent).toBe('stall')
    expect(a.stalled).toContain('barbell-bench-press')
  })

  it('opens an exercise when he names it', () => {
    const ex = findExerciseInQuestion('إزاي أعمل ضغط البنش بالبار؟')
    expect(ex?.id).toBe('barbell-bench-press')
    const a = coachAnswer('إزاي أعمل ضغط البنش بالبار؟', { profile, program, logs, today: new Date() })
    expect(a.intent).toBe('exercise')
    expect(a.exerciseId).toBe('barbell-bench-press')
  })

  it('falls back when it does not understand', () => {
    const a = coachAnswer('xyzzy', { profile, program, logs, today: new Date() })
    expect(a.intent).toBe('fallback')
  })
})

describe('the four one-tap questions, in both languages', () => {
  const ctx = { profile, program, logs, today: new Date('2026-12-07T10:00:00.000Z') }
  const cases: Array<[string, string]> = [
    ['أتمرن إيه النهاردة؟', 'today'],
    ['What do I train today?', 'today'],
    ['حجم التدريب كفاية؟', 'volume'],
    ['Is my volume enough?', 'volume'],
    ['أرقامي بتتقدم؟', 'progress'],
    ['Are my numbers moving?', 'progress'],
    ['مفيش تحسن، أعمل إيه؟', 'stall'],
    ['Nothing is improving, what now?', 'stall'],
  ]
  for (const [question, intent] of cases) {
    it(`routes "${question}" to ${intent}`, () => {
      expect(coachAnswer(question, ctx).intent).toBe(intent)
    })
  }
})

describe('lift summaries', () => {
  it('orders lifts by how often they were trained', () => {
    const lifts = liftsFor(logs)
    expect(lifts[0].exerciseId).toBe('barbell-bench-press')
    expect(lifts[0].sessions).toBe(2)
  })

  it('does not call a lift stalled when it improved', () => {
    const improving = [
      log('2026-12-01T10:00:00.000Z', 'barbell-bench-press', [[10, 60]]),
      log('2026-12-08T10:00:00.000Z', 'barbell-bench-press', [[8, 70]]),
    ]
    expect(stalledLifts(improving)).not.toContain('barbell-bench-press')
  })
})

describe('coach body parts and pain', () => {
  const ctx = { profile, program, logs, today: new Date('2026-12-07T10:00:00.000Z') }

  it('names the plan work for a body part in Arabic', () => {
    const a = coachAnswer('إيه تمارين الصدر عندي؟', ctx)
    expect(a.intent).toBe('bodypart')
    expect(a.category).toBe('chest')
    expect(a.planExercises).toContain('barbell-bench-press')
    expect(a.sets).toBeGreaterThan(0)
  })

  it('names the plan work for a body part in English', () => {
    const a = coachAnswer('what chest work do I have', ctx)
    expect(a.intent).toBe('bodypart')
    expect(a.category).toBe('chest')
  })

  it('offers library work when the plan has nothing for that part', () => {
    const a = coachAnswer('تمارين بطن', ctx)
    expect(a.intent).toBe('bodypart')
    expect(a.category).toBe('core')
    expect(a.planExercises).toEqual([])
    expect((a.libraryExercises ?? []).length).toBeGreaterThan(0)
  })

  it('counts weekly sets for that part only', () => {
    const chest = coachAnswer('تمارين الصدر', ctx)
    const core = coachAnswer('تمارين بطن', ctx)
    expect(chest.sets ?? 0).toBeGreaterThan(0)
    // core only collects secondary half-sets from the squat and the row
    expect(core.sets ?? 0).toBeLessThan(chest.sets ?? 0)
  })

  it('sends a pain question to the exercises to stay off', () => {
    const a = coachAnswer('كتفي بيوجعني', ctx)
    expect(a.intent).toBe('pain')
    expect(a.category).toBe('shoulders')
    expect(a.avoid).toContain('overhead-barbell-press')
  })

  it('sends an English pain question to the same place', () => {
    const a = coachAnswer('my shoulder hurts when I press', ctx)
    expect(a.intent).toBe('pain')
    expect(a.avoid).toContain('overhead-barbell-press')
  })

  it('does not read a plain body-part question as pain', () => {
    const a = coachAnswer('إيه تمارين الكتف في خطتي؟', ctx)
    expect(a.intent).toBe('bodypart')
  })

  it('keeps volume questions on the volume answer', () => {
    const a = coachAnswer('حجم شغلي على الصدر كفاية؟', ctx)
    expect(a.intent).toBe('volume')
  })
})

describe('every one-tap question routes where it says', () => {
  const ctx = { profile, program, logs, today: new Date('2026-12-07T10:00:00.000Z') }
  const dict = (lang: string) =>
    JSON.parse(readFileSync(`src/i18n/${lang}.json`, 'utf8')) as Record<string, string>
  const expected: Record<string, string> = {
    'coach.qToday': 'today',
    'coach.qVolume': 'volume',
    'coach.qProgress': 'progress',
    'coach.qStall': 'stall',
    'coach.qPain': 'pain',
  }

  for (const lang of ['ar', 'en']) {
    for (const [key, intent] of Object.entries(expected)) {
      it(`${lang} ${key} asks for ${intent}`, () => {
        const question = dict(lang)[key]
        expect(question).toBeTruthy()
        expect(coachAnswer(question, ctx).intent).toBe(intent)
      })
    }
  }
})

describe('week awareness', () => {
  const planned3: Profile = { ...profile, daysPerWeek: 3 }

  it('counts the sessions this week against the plan', () => {
    const a = coachAnswer('الأسبوع ده عامل إيه؟', {
      profile: planned3,
      program,
      logs,
      today: new Date('2026-12-08T12:00:00.000Z'),
    })
    expect(a.intent).toBe('week')
    expect(a.weekSessions).toBe(2)
    expect(a.weekPlanned).toBe(3)
    expect(a.programWeek).toBe(2)
    expect(a.deloadDue).toBe(false)
  })

  it('says when the deload week has come round', () => {
    const a = coachAnswer('deload', {
      profile: planned3,
      program,
      logs,
      today: new Date('2026-12-29T12:00:00.000Z'),
    })
    expect(a.intent).toBe('week')
    expect(a.programWeek).toBe(5)
    expect(a.deloadDue).toBe(true)
  })

  it('does not let a week question fall through to sets', () => {
    const a = coachAnswer('أنا ملتزم الأسبوع ده؟', { profile: planned3, program, logs, today: new Date('2026-12-08T12:00:00.000Z') })
    expect(a.intent).toBe('week')
  })
})
