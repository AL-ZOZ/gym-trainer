import { describe, expect, it } from 'vitest'
import {
  bestSet,
  epley,
  exerciseHistory,
  metricOf,
  personalBest,
  pointFor,
  totalVolume,
  trendSinceFirst,
} from '../src/engine/history'
import type { SessionLog } from '../src/engine/session'

const log = (date: string, exerciseId: string, sets: Array<[number, number | null, boolean]>): SessionLog => ({
  id: `log-${date}`,
  date,
  programDayKey: 'upper-a',
  minutes: 40,
  volumeKg: 0,
  entries: [
    {
      exerciseId,
      sets: sets.map(([reps, weightKg, done]) => ({ reps, weightKg, done })),
    },
  ],
})

describe('bestSet', () => {
  it('picks the heaviest done set and ignores undone ones', () => {
    const best = bestSet([
      { reps: 10, weightKg: 40, done: true },
      { reps: 6, weightKg: 60, done: true },
      { reps: 12, weightKg: 80, done: false },
    ])
    expect(best).toEqual({ reps: 6, weightKg: 60, done: true })
  })

  it('breaks a weight tie on reps', () => {
    const best = bestSet([
      { reps: 6, weightKg: 60, done: true },
      { reps: 9, weightKg: 60, done: true },
    ])
    expect(best?.reps).toBe(9)
  })

  it('returns null when nothing was done', () => {
    expect(bestSet([{ reps: 10, weightKg: 40, done: false }])).toBeNull()
  })
})

describe('epley', () => {
  it('estimates a one-rep max', () => {
    expect(epley(60, 10)).toBe(80)
    expect(epley(100, 1)).toBeCloseTo(103.3, 1)
  })

  it('returns 0 without load or reps', () => {
    expect(epley(0, 10)).toBe(0)
    expect(epley(60, 0)).toBe(0)
  })
})

describe('pointFor', () => {
  it('summarises one exercise inside a session', () => {
    const p = pointFor(log('2026-12-01T10:00:00.000Z', 'ex-1', [[10, 60, true], [8, 65, true], [5, 100, false]]), 'ex-1')
    expect(p).toMatchObject({ sets: 2, bestWeightKg: 65, bestReps: 8, e1rm: 82.3, volumeKg: 1120 })
  })

  it('is null when the exercise was not logged that day', () => {
    expect(pointFor(log('2026-12-01T10:00:00.000Z', 'ex-1', [[10, 60, true]]), 'ex-2')).toBeNull()
  })

  it('is null when no set was marked done', () => {
    expect(pointFor(log('2026-12-01T10:00:00.000Z', 'ex-1', [[10, 60, false]]), 'ex-1')).toBeNull()
  })
})

describe('exerciseHistory', () => {
  it('keeps only sessions with this exercise, oldest first', () => {
    const logs = [
      log('2026-12-05T10:00:00.000Z', 'ex-1', [[8, 65, true]]),
      log('2026-12-01T10:00:00.000Z', 'ex-1', [[10, 60, true]]),
      log('2026-12-03T10:00:00.000Z', 'ex-2', [[10, 60, true]]),
    ]
    const points = exerciseHistory(logs, 'ex-1')
    expect(points.map((p) => p.date)).toEqual(['2026-12-01T10:00:00.000Z', '2026-12-05T10:00:00.000Z'])
  })
})

describe('progress figures', () => {
  const points = exerciseHistory(
    [
      log('2026-12-01T10:00:00.000Z', 'ex-1', [[10, 60, true], [10, 60, true]]),
      log('2026-12-08T10:00:00.000Z', 'ex-1', [[8, 70, true]]),
    ],
    'ex-1',
  )

  it('names the best set across sessions', () => {
    expect(personalBest(points)).toMatchObject({ bestWeightKg: 70, bestReps: 8 })
  })

  it('adds the volume of every session', () => {
    expect(totalVolume(points)).toBe(1760)
  })

  it('measures the trend on the estimated max', () => {
    expect(trendSinceFirst(points)).toBe(8.7)
  })

  it('has no trend with a single session', () => {
    expect(trendSinceFirst([points[0]])).toBeNull()
  })

  it('falls back to reps for bodyweight work', () => {
    expect(metricOf({ date: '', sets: 1, bestWeightKg: 0, bestReps: 15, e1rm: 0, volumeKg: 0 })).toBe(15)
  })
})
