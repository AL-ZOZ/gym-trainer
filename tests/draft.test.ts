import { describe, expect, it } from 'vitest'
import { draftApplies, draftSets, type SessionDraft } from '../src/engine/session'

const NOW = new Date('2026-12-09T10:00:00.000Z').getTime()

const draft = (over: Partial<SessionDraft> = {}): SessionDraft => ({
  dayKey: 'upper-a',
  startedAt: NOW - 20 * 60 * 1000,
  updatedAt: NOW - 5 * 60 * 1000,
  entries: [
    {
      exerciseId: 'barbell-bench-press',
      sets: [
        { reps: 10, weightKg: 60, done: true },
        { reps: 0, weightKg: null, done: false },
      ],
    },
  ],
  ...over,
})

describe('unfinished session drafts', () => {
  it('offers a recent draft for the same day back', () => {
    expect(draftApplies(draft(), 'upper-a', NOW)).toBe(true)
  })

  it('ignores a draft from a different day', () => {
    expect(draftApplies(draft(), 'lower-a', NOW)).toBe(false)
  })

  it('lets go of a draft older than half a day', () => {
    const stale = draft({ updatedAt: NOW - 13 * 60 * 60 * 1000 })
    expect(draftApplies(stale, 'upper-a', NOW)).toBe(false)
  })

  it('ignores a draft with nothing actually logged', () => {
    const empty = draft({
      entries: [{ exerciseId: 'barbell-bench-press', sets: [{ reps: 0, weightKg: null, done: false }] }],
    })
    expect(draftApplies(empty, 'upper-a', NOW)).toBe(false)
  })

  it('counts only the sets that were ticked off', () => {
    expect(draftSets(draft())).toBe(1)
  })

  it('survives a missing draft', () => {
    expect(draftApplies(null, 'upper-a', NOW)).toBe(false)
  })
})
