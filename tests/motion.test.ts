import { describe, expect, it } from 'vitest'
import { ALL_EXERCISES } from '../src/data/exercises'
import { MAPPED_EXERCISES, PATTERNS, patternFor } from '../src/data/motion'
import { ease, figureAt, interpolate } from '../src/engine/motion'
import type { MotionParams } from '../src/data/motion'

const base: MotionParams = { crouch: 0, torso: 0, arm: 0, elbow: 0, shrug: 0, abduct: 0, posture: 'stand' }

describe('exercise movement patterns', () => {
  it('has a pattern for every exercise in the library', () => {
    const missing = ALL_EXERCISES.filter((e) => !MAPPED_EXERCISES.includes(e.id)).map((e) => e.id)
    expect(missing).toEqual([])
  })

  it('only points at patterns that exist', () => {
    for (const id of MAPPED_EXERCISES) {
      expect(PATTERNS[patternFor(id).id]).toBeTruthy()
    }
  })

  it('actually moves in every pattern', () => {
    for (const pattern of Object.values(PATTERNS)) {
      const a = figureAt(pattern.from)
      const b = figureAt(pattern.to)
      const joints = ['head', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'farKnee', 'farAnkle'] as const
      const moved = joints.some(
        (j) => Math.abs(a[j].x - b[j].x) + Math.abs(a[j].y - b[j].y) > 2,
      )
      expect(moved, `${pattern.id} has two frames that look the same`).toBe(true)
    }
  })

  it('eases between the two poses', () => {
    const pattern = PATTERNS.squat
    expect(interpolate(pattern.from, pattern.to, 0).crouch).toBeCloseTo(pattern.from.crouch)
    expect(interpolate(pattern.from, pattern.to, 1).crouch).toBeCloseTo(pattern.to.crouch)
    const mid = interpolate(pattern.from, pattern.to, 0.5)
    expect(mid.crouch).toBeGreaterThan(pattern.from.crouch)
    expect(mid.crouch).toBeLessThan(pattern.to.crouch)
    expect(ease(0)).toBe(0)
    expect(ease(1)).toBe(1)
    expect(ease(0.5)).toBeCloseTo(0.5)
  })

  it('drops the hips when the knees bend', () => {
    const standing = figureAt(base)
    const deep = figureAt({ ...base, crouch: 1 })
    expect(deep.hip.y).toBeGreaterThan(standing.hip.y)
    expect(deep.knee.x).toBeGreaterThan(standing.knee.x)
  })

  it('puts the hand overhead when the arm goes up', () => {
    const down = figureAt(base)
    const up = figureAt({ ...base, arm: 175, elbow: 0 })
    expect(up.wrist.y).toBeLessThan(up.shoulder.y)
    expect(down.wrist.y).toBeGreaterThan(down.shoulder.y)
  })

  it('lays the body flat on a bench for lying patterns', () => {
    const lying = figureAt({ ...base, posture: 'lie' })
    expect(Math.abs(lying.head.y - lying.hip.y)).toBeLessThan(10)
    expect(Math.abs(lying.head.x - lying.hip.x)).toBeGreaterThan(20)
    expect(lying.bench).not.toBeNull()
  })

  it('keeps the prone figure on the floor', () => {
    const prone = figureAt({ ...base, posture: 'prone', arm: 88, elbow: 0.2 })
    const lowest = Math.max(prone.head.y, prone.hip.y, prone.knee.y, prone.ankle.y, prone.wrist.y)
    expect(lowest).toBeLessThanOrEqual(prone.ground)
    expect(lowest).toBeGreaterThan(prone.ground - 6)
  })
})
