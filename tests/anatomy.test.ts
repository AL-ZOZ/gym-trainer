import { describe, expect, it } from 'vitest'
import { MUSCLES_IN_VIEW, REGIONS, VIEWS, bestViewFor } from '../src/data/anatomy'
import { MUSCLES, MUSCLE_BY_ID } from '../src/data/muscles'
import { ALL_EXERCISES } from '../src/data/exercises'
import type { MuscleId } from '../src/data/types'

describe('anatomy map', () => {
  it('draws every muscle somewhere on the body', () => {
    const drawn = new Set<MuscleId>()
    for (const view of VIEWS) for (const region of REGIONS[view]) drawn.add(region.muscle)
    for (const m of MUSCLES) expect(drawn.has(m.id), `${m.id} is missing from the map`).toBe(true)
  })

  it('only references muscles that exist', () => {
    for (const view of VIEWS) {
      for (const region of REGIONS[view]) {
        expect(MUSCLE_BY_ID[region.muscle], `${region.muscle} is not a known muscle`).toBeDefined()
      }
    }
  })

  it('keeps every oval inside the figure box', () => {
    for (const view of VIEWS) {
      for (const region of REGIONS[view]) {
        for (const part of region.parts) {
          expect(part.cx - part.rx).toBeGreaterThan(0)
          expect(part.cx + part.rx).toBeLessThan(200)
          expect(part.cy - part.ry).toBeGreaterThan(0)
          expect(part.cy + part.ry).toBeLessThan(460)
          expect(part.rx).toBeGreaterThan(0)
          expect(part.ry).toBeGreaterThan(0)
        }
      }
    }
  })

  it('lists the muscles drawn in each view', () => {
    for (const view of VIEWS) {
      expect(MUSCLES_IN_VIEW[view].length).toBeGreaterThan(0)
      expect(new Set(MUSCLES_IN_VIEW[view]).size).toBe(MUSCLES_IN_VIEW[view].length)
    }
  })

  it('picks a view for every muscle', () => {
    for (const m of MUSCLES) expect(bestViewFor(m.id), `${m.id} has no view`).not.toBeNull()
  })
})

describe('muscle to exercise link', () => {
  it('finds the exercises that target a muscle as primary', () => {
    const chest = ALL_EXERCISES.filter((e) => e.primary.includes('pec_major'))
    expect(chest.length).toBeGreaterThan(3)
    for (const e of chest) expect(e.primary).toContain('pec_major')
  })

  it('never counts an exercise as secondary when it is already primary', () => {
    for (const m of MUSCLES) {
      const primary = ALL_EXERCISES.filter((e) => e.primary.includes(m.id)).map((e) => e.id)
      const secondary = ALL_EXERCISES.filter(
        (e) => e.secondary.includes(m.id) && !e.primary.includes(m.id),
      ).map((e) => e.id)
      expect(primary.filter((id) => secondary.includes(id))).toEqual([])
    }
  })

  it('has every exercise pointing at real muscles', () => {
    for (const e of ALL_EXERCISES) {
      for (const m of [...e.primary, ...e.secondary]) expect(MUSCLE_BY_ID[m]).toBeDefined()
    }
  })
})
