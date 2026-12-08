import { describe, expect, it } from 'vitest'
import type { ProgramDay } from '../src/engine/types'
import {
  formatClock,
  historyLine,
  completedEntries,
  finishSession,
  previousFor,
  sessionVolumeKg,
  startSession,
  suggestNext,
} from '../src/engine/session'

const day: ProgramDay = {
  key: 'upper',
  nameEn: 'Upper body',
  nameAr: 'الجزء العلوي',
  focus: ['pec_major'],
  slots: [
    { exerciseId: 'barbell-bench-press', sets: 3, repsLow: 6, repsHigh: 10, restSec: 120, rpe: 8 },
    { exerciseId: 'barbell-row', sets: 2, repsLow: 6, repsHigh: 10, restSec: 120, rpe: 8 },
  ],
}

describe('session start', () => {
  it('prefills one row per prescribed set', () => {
    const entries = startSession(day)
    expect(entries).toHaveLength(2)
    expect(entries[0].sets).toHaveLength(3)
    expect(entries[1].sets).toHaveLength(2)
    expect(entries[0].sets.every((s) => !s.done && s.reps === 0)).toBe(true)
  })
})

describe('finishing a session', () => {
  it('keeps only exercises with at least one finished set', () => {
    const entries = startSession(day)
    entries[0].sets[0] = { reps: 8, weightKg: 60, done: true }
    const log = finishSession('upper', entries, 42, new Date('2026-12-09T10:00:00Z'))
    expect(log.entries).toHaveLength(1)
    expect(log.entries[0].exerciseId).toBe('barbell-bench-press')
    expect(log.minutes).toBe(42)
  })

  it('keeps only the finished sets, not the empty ones', () => {
    const entries = startSession(day)
    entries[0].sets[0] = { reps: 10, weightKg: 60, done: true }
    const log = finishSession('upper', entries, 30)
    expect(log.entries[0].sets).toHaveLength(1)
    expect(log.entries[0].sets[0].done).toBe(true)
  })

  it('counts volume only from finished sets that have a weight', () => {
    const entries = startSession(day)
    entries[0].sets[0] = { reps: 10, weightKg: 60, done: true }
    entries[0].sets[1] = { reps: 10, weightKg: 60, done: true }
    entries[0].sets[2] = { reps: 10, weightKg: 60, done: false }
    entries[1].sets[0] = { reps: 10, weightKg: null, done: true }
    expect(sessionVolumeKg(entries)).toBe(1200)
    expect(completedEntries(entries)).toHaveLength(2)
  })
})

describe('suggestions from the last log', () => {
  const slot = { exerciseId: 'barbell-bench-press', sets: 3, repsLow: 6, repsHigh: 10, restSec: 120, rpe: 8 }

  it('says first time when there is no history', () => {
    expect(suggestNext(slot, null).text).toBe('first')
  })

  it('asks for one more rep when the top of the range was not reached', () => {
    const s = suggestNext(slot, [
      { reps: 9, weightKg: 60, done: true },
      { reps: 8, weightKg: 60, done: true },
    ])
    expect(s.text).toBe('addRep')
    expect(s.reps).toBe(10)
    expect(s.weightKg).toBe(60)
  })

  it('adds load and drops back to the bottom of the range when every set hit the top', () => {
    const s = suggestNext(slot, [
      { reps: 10, weightKg: 60, done: true },
      { reps: 10, weightKg: 60, done: true },
    ])
    expect(s.text).toBe('addLoad')
    expect(s.reps).toBe(6)
    expect(s.weightKg).toBe(62.5)
  })

  it('finds the most recent log that has the exercise', () => {
    const logs = [
      finishSession('upper', [{ exerciseId: 'barbell-row', sets: [{ reps: 8, weightKg: 50, done: true }] }], 30, new Date('2026-12-01T10:00:00Z')),
      finishSession('upper', [{ exerciseId: 'barbell-bench-press', sets: [{ reps: 9, weightKg: 60, done: true }] }], 30, new Date('2026-12-08T10:00:00Z')),
    ]
    const prev = previousFor(logs, 'barbell-bench-press')
    expect(prev).not.toBeNull()
    expect(prev?.[0].reps).toBe(9)
  })
})

describe('rest clock and history', () => {
  it('formats the rest countdown as m:ss', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(45)).toBe('0:45')
    expect(formatClock(120)).toBe('2:00')
    expect(formatClock(-5)).toBe('0:00')
  })

  it('writes the last session as weight x reps', () => {
    expect(historyLine([{ reps: 10, weightKg: 60, done: true }, { reps: 9, weightKg: 60, done: true }])).toBe('60×10 · 60×9')
    expect(historyLine([{ reps: 12, weightKg: null, done: true }])).toBe('12')
  })
})
