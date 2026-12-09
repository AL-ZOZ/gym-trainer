import { describe, expect, it } from 'vitest'
import { EXERCISE_BY_ID } from '../src/data/exercises'
import {
  adherence,
  recentSessions,
  setsByMuscle,
  totals,
  trainedExercises,
  weekStart,
  weekStreak,
  weeklySeries,
} from '../src/engine/analytics'
import type { SessionLog } from '../src/engine/session'

const NOW = new Date(2026, 11, 9, 12, 0, 0) // Wednesday 9 December 2026

const log = (
  date: string,
  opts: { minutes?: number; volume?: number; sets?: number; exerciseId?: string; dayKey?: string } = {},
): SessionLog => {
  const sets = opts.sets ?? 3
  const exerciseId = opts.exerciseId ?? 'barbell-bench-press'
  return {
    id: `log-${date}-${exerciseId}`,
    date,
    programDayKey: opts.dayKey ?? 'upper-a',
    entries: [
      {
        exerciseId,
        sets: Array.from({ length: sets }, () => ({ reps: 8, weightKg: 60, done: true })),
      },
    ],
    minutes: opts.minutes ?? 45,
    volumeKg: opts.volume ?? 1000,
  }
}

describe('progress analytics', () => {
  it('starts the week on Monday', () => {
    const wednesday = new Date(2026, 11, 9)
    expect(weekStart(wednesday).getDate()).toBe(7)
    expect(weekStart(new Date(2026, 11, 7)).getDate()).toBe(7)
    expect(weekStart(new Date(2026, 11, 13)).getDate()).toBe(7)
  })

  it('returns the weeks asked for, oldest first, ending on this week', () => {
    const series = weeklySeries([], 4, NOW)
    expect(series).toHaveLength(4)
    expect(series[3].start).toBe('2026-12-07')
    expect(series[0].start).toBe('2026-11-16')
  })

  it('puts a session in the week it happened', () => {
    const series = weeklySeries([log('2026-12-08T18:00:00.000Z', { minutes: 50, volume: 1200, sets: 4 })], 4, NOW)
    const thisWeek = series[3]
    expect(thisWeek.sessions).toBe(1)
    expect(thisWeek.volumeKg).toBe(1200)
    expect(thisWeek.minutes).toBe(50)
    expect(thisWeek.sets).toBe(4)
    expect(series[2].sessions).toBe(0)
  })

  it('ignores sessions older than the window', () => {
    const series = weeklySeries([log('2026-11-01T10:00:00.000Z')], 4, NOW)
    expect(series.reduce((n, p) => n + p.sessions, 0)).toBe(0)
  })

  it('counts a streak of weeks in a row', () => {
    const logs = [log('2026-12-08T10:00:00.000Z'), log('2026-12-01T10:00:00.000Z'), log('2026-11-24T10:00:00.000Z')]
    expect(weekStreak(weeklySeries(logs, 6, NOW))).toBe(3)
  })

  it('does not break the streak on a week that has not finished', () => {
    const logs = [log('2026-12-01T10:00:00.000Z'), log('2026-11-24T10:00:00.000Z')]
    expect(weekStreak(weeklySeries(logs, 6, NOW))).toBe(2)
  })

  it('stops the streak at the first empty week', () => {
    const logs = [log('2026-12-08T10:00:00.000Z'), log('2026-11-24T10:00:00.000Z')]
    expect(weekStreak(weeklySeries(logs, 6, NOW))).toBe(1)
  })

  it('compares sessions done against the plan', () => {
    const series = weeklySeries([log('2026-12-08T10:00:00.000Z'), log('2026-12-02T10:00:00.000Z')], 4, NOW)
    expect(adherence(series, 4)).toEqual({ done: 2, planned: 16 })
  })

  it('adds up what he has done in total', () => {
    const logs = [log('2026-12-08T10:00:00.000Z', { minutes: 40, volume: 900, sets: 5 }), log('2026-12-01T10:00:00.000Z', { minutes: 60, volume: 1500, sets: 6 })]
    expect(totals(logs)).toEqual({ sessions: 2, sets: 11, volumeKg: 2400, minutes: 100 })
  })

  it('counts sets per primary muscle, biggest first', () => {
    const bench = EXERCISE_BY_ID['barbell-bench-press']
    const squat = EXERCISE_BY_ID['back-squat']
    const logs = [
      log('2026-12-08T10:00:00.000Z', { exerciseId: 'barbell-bench-press', sets: 4 }),
      log('2026-12-07T10:00:00.000Z', { exerciseId: 'back-squat', sets: 6 }),
    ]
    const rows = setsByMuscle(logs, 4, NOW)
    const benchMuscle = bench.primary[0]
    const squatMuscle = squat.primary[0]
    expect(rows[0]).toEqual({ muscle: squatMuscle, sets: 6 })
    expect(rows.find((r) => r.muscle === benchMuscle)?.sets).toBe(4)
  })

  it('ignores sets that were not completed', () => {
    const skipped: SessionLog = {
      ...log('2026-12-08T10:00:00.000Z'),
      entries: [
        {
          exerciseId: 'barbell-bench-press',
          sets: [
            { reps: 8, weightKg: 60, done: true },
            { reps: 8, weightKg: 60, done: false },
          ],
        },
      ],
    }
    const rows = setsByMuscle([skipped], 4, NOW)
    expect(rows.reduce((n, r) => n + r.sets, 0)).toBe(1)
  })

  it('lists the newest sessions first', () => {
    const logs = [log('2026-11-20T10:00:00.000Z'), log('2026-12-08T10:00:00.000Z'), log('2026-12-01T10:00:00.000Z')]
    expect(recentSessions(logs, 2).map((l) => l.date.slice(0, 10))).toEqual(['2026-12-08', '2026-12-01'])
  })

  it('lists the exercises he repeats, most repeated first', () => {
    const logs = [
      log('2026-11-02T10:00:00.000Z', { exerciseId: 'barbell-bench-press' }),
      log('2026-11-09T10:00:00.000Z', { exerciseId: 'barbell-bench-press' }),
      log('2026-11-16T10:00:00.000Z', { exerciseId: 'barbell-bench-press' }),
      log('2026-11-10T10:00:00.000Z', { exerciseId: 'barbell-row' }),
      log('2026-11-11T10:00:00.000Z', { exerciseId: 'barbell-row' }),
    ]
    const rows = trainedExercises(logs)
    expect(rows.map((r) => r.exerciseId)).toEqual(['barbell-bench-press', 'barbell-row'])
    expect(rows[0].sessions).toBe(3)
    expect(rows[1].sessions).toBe(2)
    expect(rows[0].bestWeightKg).toBe(60)
  })

  it('leaves out an exercise he never finished a set of', () => {
    const skipped: SessionLog = {
      ...log('2026-11-20T10:00:00.000Z', { exerciseId: 'barbell-row' }),
      entries: [
        {
          exerciseId: 'barbell-row',
          sets: [{ reps: 8, weightKg: 60, done: false }],
        },
      ],
    }
    const rows = trainedExercises([...[
      log('2026-11-02T10:00:00.000Z', { exerciseId: 'barbell-bench-press' }),
      log('2026-11-09T10:00:00.000Z', { exerciseId: 'barbell-bench-press' }),
    ], skipped])
    expect(rows.map((r) => r.exerciseId)).toEqual(['barbell-bench-press'])
  })

  it('caps the list so the screen stays readable', () => {
    const logs = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, i) =>
      log(`2026-11-0${i + 1}T10:00:00.000Z`, { exerciseId: `ex-${id}` }),
    )
    expect(trainedExercises(logs, 3).length).toBe(3)
  })

  it('reads a hold in seconds, a bodyweight set in reps, and a lift in kilos', () => {
    const entry = (exerciseId: string, reps: number, weightKg: number | null): SessionLog => ({
      id: `log-${exerciseId}-${reps}`,
      date: '2026-11-02T10:00:00.000Z',
      programDayKey: 'upper-a',
      entries: [{ exerciseId, sets: [{ reps, weightKg, done: true }] }],
      minutes: 40,
      volumeKg: 0,
    })
    const rows = trainedExercises([
      entry('plank', 45, null),
      entry('push-up-plus', 12, null),
      entry('barbell-bench-press', 8, 60),
    ])
    const measure = new Map(rows.map((r) => [r.exerciseId, r.measure]))
    expect(measure.get('plank')).toBe('time')
    expect(measure.get('push-up-plus')).toBe('reps')
    expect(measure.get('barbell-bench-press')).toBe('load')
  })
})
