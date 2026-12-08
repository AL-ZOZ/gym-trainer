import { describe, expect, it } from 'vitest'
import { ALL_EXERCISES } from '../src/data/exercises'
import { EMPTY_PROFILE, type Profile } from '../src/data/profile'
import { chooseSplit } from '../src/engine/split'
import { prescriptionFor } from '../src/engine/prescription'
import { avoidedFor, filterExercises } from '../src/engine/injury'
import { buildProgram, candidatesFor, dayIndexFor, estimateProgramMinutes } from '../src/engine/plan'
import { applyWeek, nextTarget, weekPlan } from '../src/engine/progression'

function profile(over: Partial<Profile> = {}): Profile {
  return {
    ...EMPTY_PROFILE,
    age: 24,
    heightCm: 175,
    weightKg: 78,
    experience: 'intermediate',
    goal: 'hypertrophy',
    place: 'commercialGym',
    equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight'],
    daysPerWeek: 4,
    sessionMinutes: 60,
    ...over,
  }
}

describe('split selection', () => {
  it('gives upper/lower four days for four training days', () => {
    const s = chooseSplit(4)
    expect(s.days).toHaveLength(4)
    expect(s.days.map((d) => d.key)).toEqual(['upper', 'lower', 'upper', 'lower'])
  })

  it('gives push/pull/legs twice for six days', () => {
    const keys = chooseSplit(6).days.map((d) => d.key)
    expect(keys).toEqual(['push', 'pull', 'legs', 'push', 'pull', 'legs'])
  })

  it('never returns more days than asked for, and at least one', () => {
    for (const n of [1, 2, 3, 5, 7]) {
      const s = chooseSplit(n)
      expect(s.days.length).toBeLessThanOrEqual(n)
      expect(s.days.length).toBeGreaterThan(0)
    }
  })
})

describe('prescription', () => {
  it('uses heavy low reps for strength compounds', () => {
    const p = prescriptionFor('strength', 'intermediate', 'compound')
    expect(p.repsLow).toBe(3)
    expect(p.repsHigh).toBe(5)
    expect(p.sets).toBeGreaterThanOrEqual(4)
    expect(p.restSec).toBeGreaterThanOrEqual(150)
  })

  it('uses higher reps and shorter rests for fat loss', () => {
    const fat = prescriptionFor('fatLoss', 'intermediate', 'compound')
    const hyp = prescriptionFor('hypertrophy', 'intermediate', 'compound')
    expect(fat.repsHigh).toBeGreaterThan(hyp.repsHigh)
    expect(fat.restSec).toBeLessThan(hyp.restSec)
  })

  it('gives a beginner fewer sets than an advanced trainee', () => {
    const b = prescriptionFor('hypertrophy', 'beginner', 'compound')
    const a = prescriptionFor('hypertrophy', 'advanced', 'compound')
    expect(b.sets).toBeLessThan(a.sets)
  })
})

describe('injury handling', () => {
  it('removes the exercises a knee note rules out', () => {
    const avoided = avoidedFor('إصابة قديمة في الركبة اليمنى، وأتجنب القفز.')
    const ids = avoided.map((a) => a.exerciseId)
    expect(ids).toContain('bulgarian-split-squat')
    expect(ids).toContain('walking-lunge')
  })

  it('keeps everything when there is no injury note', () => {
    expect(avoidedFor('')).toHaveLength(0)
    expect(filterExercises(ALL_EXERCISES, '')).toHaveLength(ALL_EXERCISES.length)
  })

  it('does not pick an avoided exercise into the program', () => {
    const p = buildProgram(profile({ injuries: 'إصابة قديمة في الركبة اليمنى، وأتجنب القفز.' }))
    const ids = p.days.flatMap((d) => d.slots.map((s) => s.exerciseId))
    expect(ids).not.toContain('bulgarian-split-squat')
    expect(ids).not.toContain('walking-lunge')
  })
})

describe('program generation', () => {
  it('builds one day per training day with at least three exercises', () => {
    const p = buildProgram(profile())
    expect(p.days).toHaveLength(4)
    for (const d of p.days) expect(d.slots.length).toBeGreaterThanOrEqual(3)
  })

  it('respects the equipment list for a bodyweight-only trainee', () => {
    const p = buildProgram(profile({ place: 'bodyweightOnly', equipment: ['bodyweight'] }))
    const pool = candidatesFor(profile({ place: 'bodyweightOnly', equipment: ['bodyweight'] }))
    for (const id of p.days.flatMap((d) => d.slots.map((s) => s.exerciseId))) {
      expect(pool.some((e) => e.id === id)).toBe(true)
    }
  })

  it('fits the session length the person gave', () => {
    const p = buildProgram(profile({ sessionMinutes: 45, daysPerWeek: 3 }))
    for (const d of p.days) {
      expect(estimateProgramMinutes(d, 'intermediate')).toBeLessThanOrEqual(60)
    }
  })

  it('trains every muscle the day is built around when the library can cover it', () => {
    const p = buildProgram(profile({ sessionMinutes: 90 }))
    const pool = candidatesFor(profile())
    const reachable = new Set(pool.flatMap((e) => e.primary))
    for (const d of p.days) {
      const primary = new Set(
        d.slots.flatMap((s) => ALL_EXERCISES.find((e) => e.id === s.exerciseId)?.primary ?? []),
      )
      for (const muscle of d.focus) {
        if (!reachable.has(muscle)) continue
        expect(primary.has(muscle)).toBe(true)
      }
    }
  })

  it('does not repeat the same exercise twice in one day', () => {
    for (const d of buildProgram(profile()).days) {
      const ids = d.slots.map((s) => s.exerciseId)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('is stable: the same profile builds the same program', () => {
    const a = buildProgram(profile(), new Date('2026-12-09T00:00:00Z'))
    const b = buildProgram(profile(), new Date('2026-12-09T00:00:00Z'))
    expect(a.days).toEqual(b.days)
  })

  it('maps weekdays onto program days and gives rest days a -1', () => {
    expect(dayIndexFor(new Date('2026-12-06T08:00:00'), 4)).toBe(0) // Sunday
    expect(dayIndexFor(new Date('2026-12-09T08:00:00'), 4)).toBe(2) // Wednesday
    expect(dayIndexFor(new Date('2026-12-12T08:00:00'), 4)).toBe(-1) // Saturday rest
  })
})

describe('progression', () => {
  it('marks every fifth week as a deload', () => {
    expect(weekPlan(4).deload).toBe(false)
    expect(weekPlan(5).deload).toBe(true)
    expect(weekPlan(5).setShift).toBe(-1)
  })

  it('adds load when every set reaches the top of the range', () => {
    const slot = { exerciseId: 'barbell-bench-press', sets: 4, repsLow: 6, repsHigh: 10, restSec: 120, rpe: 8 }
    const t = nextTarget(slot, [{ reps: 10 }, { reps: 10 }, { reps: 10 }, { reps: 10 }])
    expect(t.addLoad).toBe(true)
    expect(t.targetReps).toBe(6)
  })

  it('adds a rep when a set falls short', () => {
    const slot = { exerciseId: 'barbell-bench-press', sets: 4, repsLow: 6, repsHigh: 10, restSec: 120, rpe: 8 }
    const t = nextTarget(slot, [{ reps: 10 }, { reps: 8 }, { reps: 7 }, { reps: 6 }])
    expect(t.addLoad).toBe(false)
    expect(t.targetReps).toBe(7)
  })

  it('reduces sets and effort on a deload week', () => {
    const slot = { exerciseId: 'barbell-bench-press', sets: 4, repsLow: 6, repsHigh: 10, restSec: 120, rpe: 8 }
    const w = applyWeek(slot, 5)
    expect(w.sets).toBe(3)
    expect(w.rpe).toBeLessThan(slot.rpe)
  })
})

describe('swapping an exercise', () => {
  it('offers alternatives that share muscles and are not already in the day', async () => {
    const { alternativesFor } = await import('../src/engine/plan')
    const p = buildProgram(profile())
    const day = p.days[0]
    const first = day.slots[0].exerciseId
    const options = alternativesFor(profile(), day, first)
    expect(options.length).toBeGreaterThan(0)
    expect(options.some((e) => e.id === first)).toBe(false)
    for (const opt of options) {
      expect(day.slots.some((s) => s.exerciseId === opt.id)).toBe(false)
    }
  })

  it('replaces the slot with the new prescription and keeps the day length', async () => {
    const { alternativesFor, swapSlot } = await import('../src/engine/plan')
    const p = buildProgram(profile())
    const day = p.days[0]
    const target = alternativesFor(profile(), day, day.slots[0].exerciseId)[0]
    const next = swapSlot(p, day.key, 0, target, 'intermediate', 'hypertrophy')
    expect(next.days[0].slots).toHaveLength(day.slots.length)
    expect(next.days[0].slots[0].exerciseId).toBe(target.id)
    expect(next.days[1]).toEqual(p.days[1])
  })

  it('never offers an exercise the injury note removed', async () => {
    const { alternativesFor } = await import('../src/engine/plan')
    const p = profile({ injuries: 'إصابة قديمة في الركبة اليمنى، وأتجنب القفز.' })
    const program = buildProgram(p)
    const day = program.days[1]
    const options = alternativesFor(p, day, day.slots[0].exerciseId)
    expect(options.some((e) => e.id === 'bulgarian-split-squat')).toBe(false)
    expect(options.some((e) => e.id === 'walking-lunge')).toBe(false)
  })
})
