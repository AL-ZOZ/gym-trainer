import { describe, expect, it } from 'vitest'
import { EXERCISE_BY_ID } from '../src/data/exercises'
import { EMPTY_PROFILE } from '../src/data/profile'
import type { Profile } from '../src/data/profile'
import { avoidedFor } from '../src/engine/injury'
import {
  buildProgram,
  candidatesFor,
  dayCandidates,
  insertSlot,
  moveSlot,
  removeSlot,
  setSlotReps,
  setSlotRest,
  setSlotSets,
} from '../src/engine/plan'

const profile = (over: Partial<Profile> = {}): Profile => ({
  ...EMPTY_PROFILE,
  age: 24,
  heightCm: 175,
  weightKg: 78,
  experience: 'intermediate',
  goal: 'hypertrophy',
  place: 'commercialGym',
  equipment: ['barbell', 'dumbbell', 'machine', 'cable'],
  daysPerWeek: 4,
  sessionMinutes: 60,
  ...over,
})

const program = buildProgram(profile())
const day = program.days[0]

describe('editing a day by hand', () => {
  it('removes only the exercise he dropped', () => {
    const before = day.slots.map((s) => s.exerciseId)
    const after = removeSlot(program, day.key, 1)
    const slots = after.days.find((d) => d.key === day.key)!.slots
    expect(slots.map((s) => s.exerciseId)).toEqual(before.filter((_, i) => i !== 1))
    expect(slots.length).toBe(before.length - 1)
  })

  it('leaves the other days alone', () => {
    const after = removeSlot(program, day.key, 0)
    for (const other of program.days.filter((d) => d.key !== day.key)) {
      expect(after.days.find((d) => d.key === other.key)).toEqual(other)
    }
    expect(after.goal).toBe(program.goal)
    expect(after.daysPerWeek).toBe(program.daysPerWeek)
  })

  it('adds an exercise with a real prescription', () => {
    const extra = dayCandidates(profile(), day, 1)[0]
    const after = insertSlot(program, day.key, extra, 'intermediate', program.goal)
    const slots = after.days.find((d) => d.key === day.key)!.slots
    const added = slots[slots.length - 1]
    expect(added.exerciseId).toBe(extra.id)
    expect(added.sets).toBeGreaterThanOrEqual(2)
    expect(added.sets).toBeLessThanOrEqual(6)
    expect(added.repsLow).toBeLessThanOrEqual(added.repsHigh)
    expect(added.restSec).toBeGreaterThan(0)
  })

  it('can put the added exercise first', () => {
    const extra = dayCandidates(profile(), day, 1)[0]
    const after = insertSlot(program, day.key, extra, 'beginner', program.goal, 0)
    expect(after.days.find((d) => d.key === day.key)!.slots[0].exerciseId).toBe(extra.id)
  })

  it('keeps sets inside what a person can do', () => {
    const key = day.key
    const at = (sets: number) => setSlotSets(program, key, 0, sets).days.find((d) => d.key === key)!.slots[0].sets
    expect(at(4)).toBe(4)
    expect(at(0)).toBe(1)
    expect(at(-3)).toBe(1)
    expect(at(99)).toBe(8)
    expect(at(3.6)).toBe(4)
  })

  it('offers only exercises he can do and does not already have', () => {
    const allowed = new Set(candidatesFor(profile()).map((e) => e.id))
    const inDay = new Set(day.slots.map((s) => s.exerciseId))
    const list = dayCandidates(profile(), day, 10)
    expect(list.length).toBeGreaterThan(0)
    for (const e of list) {
      expect(allowed.has(e.id)).toBe(true)
      expect(inDay.has(e.id)).toBe(false)
      expect(EXERCISE_BY_ID[e.id]).toBeTruthy()
    }
  })

  it('puts exercises that train the day focus first', () => {
    const list = dayCandidates(profile(), day, 5)
    const hits = (id: string) => {
      const e = EXERCISE_BY_ID[id]
      return e.primary.filter((m) => day.focus.includes(m)).length
    }
    expect(hits(list[0].id)).toBeGreaterThan(0)
  })

  it('never suggests an exercise his notes rule out', () => {
    const hurt = profile({ injuries: 'shoulder pain' })
    const avoided = new Set(avoidedFor(hurt.injuries).map((a) => a.exerciseId))
    expect(avoided.size).toBeGreaterThan(0)
    const list = dayCandidates(hurt, buildProgram(hurt).days[0], 12)
    for (const e of list) expect(avoided.has(e.id)).toBe(false)
  })

  it('moves an exercise up and down the day', () => {
    const before = day.slots.map((s) => s.exerciseId)
    const up = moveSlot(program, day.key, 2, 1)
    expect(up.days.find((d) => d.key === day.key)!.slots.map((s) => s.exerciseId)).toEqual([
      before[0],
      before[2],
      before[1],
      ...before.slice(3),
    ])
    const back = moveSlot(up, day.key, 1, 2)
    expect(back.days.find((d) => d.key === day.key)!.slots.map((s) => s.exerciseId)).toEqual(before)
  })

  it('ignores a move that would fall off the day', () => {
    expect(moveSlot(program, day.key, 0, -1)).toEqual(program)
    expect(moveSlot(program, day.key, day.slots.length - 1, day.slots.length)).toEqual(program)
    expect(moveSlot(program, day.key, 1, 1)).toEqual(program)
  })

  it('shifts the whole rep window and never inverts it', () => {
    const reps = (delta: number) => {
      const slot = setSlotReps(program, day.key, 0, delta).days.find((d) => d.key === day.key)!.slots[0]
      return [slot.repsLow, slot.repsHigh]
    }
    const [low, high] = [day.slots[0].repsLow, day.slots[0].repsHigh]
    expect(reps(2)).toEqual([low + 2, high + 2])
    expect(reps(-1)).toEqual([low - 1, high - 1])
    const floor = reps(-99)
    expect(floor[0]).toBe(1)
    expect(floor[1]).toBeGreaterThanOrEqual(1)
    const ceiling = reps(99)
    expect(ceiling[1]).toBe(30)
    expect(ceiling[0]).toBeLessThanOrEqual(30)
  })

  it('sets the rest in quarter minutes and keeps it inside a usable range', () => {
    const rest = (sec: number) =>
      setSlotRest(program, day.key, 0, sec).days.find((d) => d.key === day.key)!.slots[0].restSec
    const start = day.slots[0].restSec
    expect(rest(start + 15)).toBe(Math.min(300, start + 15))
    expect(rest(start - 15)).toBe(Math.max(15, start - 15))
    expect(rest(7)).toBe(15)
    expect(rest(97)).toBe(90)
    expect(rest(9999)).toBe(300)
  })

  it('changes the rest on one exercise and nothing else', () => {
    const after = setSlotRest(program, day.key, 1, 60)
    const slots = after.days.find((d) => d.key === day.key)!.slots
    expect(slots[1].restSec).toBe(60)
    expect(slots[1].exerciseId).toBe(day.slots[1].exerciseId)
    expect(slots.filter((_, i) => i !== 1)).toEqual(day.slots.filter((_, i) => i !== 1))
    for (const other of program.days.filter((d) => d.key !== day.key)) {
      expect(after.days.find((d) => d.key === other.key)).toEqual(other)
    }
  })
})
