import { describe, expect, it } from 'vitest'
import { EMPTY_PROFILE, type Profile } from '../src/data/profile'
import { buildProgram } from '../src/engine/plan'
import { MAX_WEEKLY_SETS, MIN_WEEKLY_SETS, underTrained, untrained, weeklyVolume } from '../src/engine/volume'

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

const sets = (p: Profile, muscle: string) =>
  weeklyVolume(buildProgram(p)).find((v) => v.muscle === muscle)?.sets ?? 0

describe('weekly volume', () => {
  it('counts primary sets in full and secondary sets in half', () => {
    const program = buildProgram(profile())
    const total = weeklyVolume(program).reduce((sum, v) => sum + v.sets, 0)
    const slotSets = program.days.flatMap((d) => d.slots).reduce((sum, s) => sum + s.sets, 0)
    expect(total).toBeGreaterThan(slotSets)
  })

  it('gives the big muscles real weekly work', () => {
    const p = profile()
    for (const muscle of ['quads', 'lats', 'pec_major', 'hamstrings']) {
      expect(sets(p, muscle)).toBeGreaterThanOrEqual(MIN_WEEKLY_SETS)
    }
  })

  it('gives the abs direct work every week', () => {
    expect(sets(profile(), 'rectus_abdominis')).toBeGreaterThanOrEqual(MIN_WEEKLY_SETS)
    expect(untrained(buildProgram(profile())).map((v) => v.muscle)).not.toContain('rectus_abdominis')
  })

  it('never stacks an absurd weekly load on one muscle', () => {
    for (const v of weeklyVolume(buildProgram(profile()))) {
      expect(v.sets).toBeLessThanOrEqual(MAX_WEEKLY_SETS * 1.5)
    }
  })

  it('reports muscles the library cannot reach instead of pretending they are trained', () => {
    const program = buildProgram(profile())
    const volumes = weeklyVolume(program)
    const missing = untrained(program).map((v) => v.muscle)
    expect(missing.length).toBeGreaterThan(0)
    for (const id of missing) expect(volumes.find((v) => v.muscle === id)?.sets).toBe(0)
    const trained = volumes.filter((v) => v.sets > 0).map((v) => v.muscle)
    expect(missing.some((id) => trained.includes(id))).toBe(false)
  })

  it('adds total weekly work when the person trains more days', () => {
    const total = (days: number) =>
      weeklyVolume(buildProgram(profile({ daysPerWeek: days }))).reduce((sum, v) => sum + v.sets, 0)
    expect(total(4)).toBeGreaterThan(total(2))
    expect(total(6)).toBeGreaterThan(total(4))
  })

  it('lists muscles below the weekly minimum', () => {
    const under = underTrained(buildProgram(profile())).map((v) => v.muscle)
    expect(under.length).toBeGreaterThan(0)
    expect(under).not.toContain('quads')
  })
})
