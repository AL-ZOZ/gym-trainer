import { describe, expect, it } from 'vitest'
import {
  benchPose,
  rowPose,
  squatPose,
  overheadPressPose,
  deadliftPose,
  curlPose,
  kneeAngle,
  elbowAngle,
  RIG,
  MOVER_CYCLE,
  MOVERS,
  moverFor,
  type Joints,
} from '../src/engine/mover'

const dist = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

// Sample a whole cycle so nothing depends on one lucky frame.
const samples = (fn: (t: number) => Joints, cycle: number) =>
  Array.from({ length: 40 }, (_, i) => fn((i / 40) * cycle))

describe('bench press form', () => {
  const cycle = MOVER_CYCLE['barbell-bench-press']
  const all = samples(benchPose, cycle)
  const bottom = all.reduce((a, b) => (b.bar!.center.y < a.bar!.center.y ? b : a))
  const top = all.reduce((a, b) => (b.bar!.center.y > a.bar!.center.y ? b : a))

  it('bends the elbows at the chest and locks them at the top', () => {
    expect(elbowAngle(bottom)).toBeGreaterThan(30)
    expect(elbowAngle(bottom)).toBeLessThan(80)
    expect(elbowAngle(top)).toBeGreaterThan(150)
  })

  it('brings the bar down to the sternum and back up over the shoulder', () => {
    const chestZ = bottom.chest.z
    expect(bottom.bar!.center.z).toBeGreaterThan(chestZ)
    expect(bottom.bar!.center.z).toBeLessThan(chestZ + 0.13)
    expect(Math.abs(top.bar!.center.z - top.shoulders.l.z)).toBeLessThan(0.10)
    // The bar clears the chest: it never sinks into the torso.
    expect(bottom.bar!.center.y - bottom.chest.y).toBeGreaterThan(0.10)
  })

  it('rests the back on the bench and the elbows below the bar at the touch', () => {
    for (const j of all) {
      expect(j.chest.y - RIG.benchTop).toBeGreaterThan(0.08)
      expect(j.chest.y - RIG.benchTop).toBeLessThan(0.14)
      expect(j.pelvis.y - RIG.benchTop).toBeGreaterThan(0.08)
    }
    expect(bottom.elbows.l.y).toBeLessThan(bottom.hands.l.y - 0.05)
    expect(bottom.elbows.l.x).toBeGreaterThan(bottom.shoulders.l.x)
  })

  it('keeps the bar over the chest, not the neck or the belly', () => {
    for (const j of all) {
      expect(j.bar!.center.z).toBeGreaterThan(-0.16)
      expect(j.bar!.center.z).toBeLessThan(0.06)
    }
  })

  it('holds the shoulders set: they do not travel with the bar', () => {
    const ys = all.map((j) => j.shoulders.l.y)
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.001)
  })

  it('keeps both feet planted and both hands on the bar', () => {
    for (const j of all) {
      expect(dist(j.ankles.l, { x: 0.17, y: RIG.ankleY, z: 0.60 })).toBeLessThan(0.001)
      expect(Math.abs(j.hands.l.y - j.bar!.center.y)).toBeLessThan(0.001)
    }
  })

  it('never asks a limb to be longer than it is', () => {
    for (const j of all) {
      expect(dist(j.shoulders.l, j.hands.l)).toBeLessThanOrEqual(RIG.upperArm + RIG.forearm + 0.001)
      expect(dist(j.hips.l, j.ankles.l)).toBeLessThanOrEqual(RIG.thigh + RIG.shin + 0.001)
    }
  })
})

describe('barbell row form', () => {
  const cycle = MOVER_CYCLE['barbell-row']
  const all = samples(rowPose, cycle)
  const hang = all.reduce((a, b) => (b.bar!.center.y < a.bar!.center.y ? b : a))
  const top = all.reduce((a, b) => (b.bar!.center.y > a.bar!.center.y ? b : a))

  it('starts long and finishes with the elbows behind the ribs', () => {
    expect(elbowAngle(hang)).toBeGreaterThan(140)
    expect(elbowAngle(top)).toBeLessThan(95)
  })

  it('holds the hinge through the rep instead of standing up', () => {
    const torso = all.map((j) => {
      const v = { x: 0, y: j.chest.y - j.pelvis.y, z: j.chest.z - j.pelvis.z }
      return (Math.atan2(v.y, v.z) * 180) / Math.PI
    })
    for (const a of torso) {
      expect(a).toBeGreaterThan(38)
      expect(a).toBeLessThan(58)
    }
  })

  it('pulls the bar up, not forward', () => {
    const zs = all.map((j) => j.bar!.center.z)
    expect(Math.max(...zs) - Math.min(...zs)).toBeLessThan(0.10)
    expect(top.bar!.center.y - hang.bar!.center.y).toBeGreaterThan(0.3)
  })
})

describe('back squat form', () => {
  const cycle = MOVER_CYCLE['back-squat']
  const all = samples(squatPose, cycle)
  const bottom = all.reduce((a, b) => (b.pelvis.y < a.pelvis.y ? b : a))
  const top = all.reduce((a, b) => (b.pelvis.y > a.pelvis.y ? b : a))

  it('reaches depth: hips drop to about knee height', () => {
    expect(kneeAngle(bottom)).toBeGreaterThan(50)
    expect(kneeAngle(bottom)).toBeLessThan(95)
    expect(top.pelvis.y - bottom.pelvis.y).toBeGreaterThan(0.42)
    expect(bottom.pelvis.y - bottom.knees.l.y).toBeLessThan(0.20)
  })

  it('stands up straight at the top', () => {
    expect(kneeAngle(top)).toBeGreaterThan(165)
  })

  it('keeps the bar over the mid foot for the whole rep', () => {
    for (const j of all) {
      expect(Math.abs(j.bar!.center.z - j.ankles.l.z)).toBeLessThan(0.09)
    }
  })

  it('keeps the knees tracking forward, not caving or shooting past the toes', () => {
    for (const j of all) {
      expect(j.knees.l.z).toBeGreaterThan(j.ankles.l.z - 0.02)
      expect(j.knees.l.z - j.ankles.l.z).toBeLessThan(0.36)
    }
  })

  it('keeps both feet planted', () => {
    for (const j of all) {
      expect(dist(j.ankles.l, { x: 0.17, y: RIG.ankleY, z: 0 })).toBeLessThan(0.001)
    }
  })
})

describe('mover registry', () => {
  it('knows the animated exercises and nothing else', () => {
    for (const id of ['barbell-bench-press', 'barbell-row', 'back-squat', 'overhead-barbell-press', 'conventional-deadlift', 'barbell-curl']) {
      expect(moverFor(id)).toBe(id)
    }
    expect(moverFor('lat-pulldown')).toBeNull()
    expect(Object.keys(MOVERS)).toHaveLength(6)
  })

  it('loops cleanly: the last frame meets the first', () => {
    for (const id of Object.keys(MOVERS) as (keyof typeof MOVERS)[]) {
      const fn = MOVERS[id]
      const cycle = MOVER_CYCLE[id]
      const a = fn(0)
      const b = fn(cycle)
      expect(dist(a.bar!.center, b.bar!.center)).toBeLessThan(0.01)
      expect(dist(a.pelvis, b.pelvis)).toBeLessThan(0.01)
    }
  })

  it('moves smoothly: no joint jumps between frames', () => {
    for (const id of Object.keys(MOVERS) as (keyof typeof MOVERS)[]) {
      const fn = MOVERS[id]
      const cycle = MOVER_CYCLE[id]
      const n = 200
      let worst = 0
      for (let i = 0; i < n; i++) {
        const a = fn((i / n) * cycle)
        const b = fn(((i + 1) / n) * cycle)
        worst = Math.max(worst, dist(a.bar!.center, b.bar!.center), dist(a.knees.l, b.knees.l), dist(a.elbows.l, b.elbows.l))
      }
      expect(worst).toBeLessThan(0.06)
    }
  })

  it('has a tempo that reads as lifting, not a demo', () => {
    // Two to three seconds down, a beat, then a quicker drive.
    expect(MOVER_CYCLE['barbell-bench-press']).toBeGreaterThan(3.5)
    expect(MOVER_CYCLE['back-squat']).toBeGreaterThan(4)
    expect(MOVER_CYCLE['barbell-row']).toBeGreaterThan(3)
  })
})

describe('overhead press form', () => {
  const cycle = MOVER_CYCLE['overhead-barbell-press']
  const all = samples(overheadPressPose, cycle)
  const bottom = all.reduce((a, b) => (b.bar!.center.y < a.bar!.center.y ? b : a))
  const top = all.reduce((a, b) => (b.bar!.center.y > a.bar!.center.y ? b : a))

  it('starts at the collar and locks out overhead', () => {
    expect(top.bar!.center.y - bottom.bar!.center.y).toBeGreaterThan(0.4)
    expect(top.bar!.center.y).toBeGreaterThan(top.head.y + 0.2)
    expect(bottom.bar!.center.y).toBeLessThan(bottom.head.y)
  })

  it('bends the elbows in the rack and straightens them at lockout', () => {
    expect(elbowAngle(bottom)).toBeLessThan(95)
    expect(elbowAngle(top)).toBeGreaterThan(160)
  })

  it('keeps both palms on the bar, with the fingers a hand past it', () => {
    for (const j of all) {
      expect(dist(j.hands.l, j.bar!.center)).toBeLessThan(0.3)
      expect(dist(j.hands.r, j.bar!.center)).toBeLessThan(0.3)
      // The hand runs from the palm on the bar out to the fingertips.
      expect(Math.abs(j.hands.l.y - j.bar!.center.y)).toBeLessThan(0.08)
      expect(Math.abs(j.hands.l.x)).toBeGreaterThan(0.21)
      expect(Math.abs(j.hands.l.x)).toBeLessThan(0.26)
    }
  })

  it('keeps the feet planted', () => {
    for (const j of all) {
      expect(j.ankles.l.y).toBeCloseTo(RIG.ankleY, 3)
      expect(j.ankles.r.y).toBeCloseTo(RIG.ankleY, 3)
    }
  })
})

describe('deadlift form', () => {
  const cycle = MOVER_CYCLE['conventional-deadlift']
  const all = samples(deadliftPose, cycle)
  const bottom = all.reduce((a, b) => (b.bar!.center.y < a.bar!.center.y ? b : a))
  const top = all.reduce((a, b) => (b.bar!.center.y > a.bar!.center.y ? b : a))

  it('starts with the bar on the floor', () => {
    expect(bottom.bar!.center.y).toBeLessThan(0.3)
    expect(bottom.bar!.center.y).toBeGreaterThan(0.18)
  })

  it('stands up and finishes with the bar at the thighs', () => {
    expect(top.bar!.center.y).toBeGreaterThan(0.7)
    expect(top.pelvis.y).toBeGreaterThan(bottom.pelvis.y + 0.25)
  })

  it('hinges the knees at the floor and straightens them at lockout', () => {
    expect(kneeAngle(bottom)).toBeLessThan(150)
    expect(kneeAngle(top)).toBeGreaterThan(160)
  })

  it('keeps the arms long through the pull', () => {
    for (const j of all) expect(elbowAngle(j)).toBeGreaterThan(130)
  })
})

describe('barbell curl form', () => {
  const cycle = MOVER_CYCLE['barbell-curl']
  const all = samples(curlPose, cycle)
  const bottom = all.reduce((a, b) => (b.bar!.center.y < a.bar!.center.y ? b : a))
  const top = all.reduce((a, b) => (b.bar!.center.y > a.bar!.center.y ? b : a))

  it('lifts the bar from the thighs to the chest', () => {
    expect(top.bar!.center.y - bottom.bar!.center.y).toBeGreaterThan(0.3)
    expect(top.bar!.center.z).toBeGreaterThan(bottom.bar!.center.z + 0.2)
  })

  it('pins the elbows at the sides', () => {
    for (const j of all) {
      expect(dist(j.elbows.l, bottom.elbows.l)).toBeLessThan(0.02)
      expect(Math.abs(j.elbows.l.x - RIG.shoulderX)).toBeLessThan(0.05)
    }
  })

  it('closes the elbow at the top and opens it at the bottom', () => {
    expect(elbowAngle(bottom)).toBeGreaterThan(150)
    expect(elbowAngle(top)).toBeLessThan(80)
  })
})

describe('the animated library', () => {
  it('animates the six main lifts and nothing else', () => {
    const ids = ['barbell-bench-press', 'barbell-row', 'back-squat', 'overhead-barbell-press', 'conventional-deadlift', 'barbell-curl']
    for (const id of ids) expect(moverFor(id)).toBe(id)
    expect(moverFor('leg-press')).toBeNull()
  })

  it('moves smoothly, with no frame where a joint jumps', () => {
    for (const id of Object.keys(MOVERS) as (keyof typeof MOVERS)[]) {
      const fn = MOVERS[id]
      const cycle = MOVER_CYCLE[id]
      let worst = 0
      for (let i = 0; i < 60; i++) {
        const a = fn((i / 60) * cycle)
        const b = fn(((i + 1) / 60) * cycle)
        worst = Math.max(worst, dist(a.bar!.center, b.bar!.center), dist(a.knees.l, b.knees.l), dist(a.elbows.l, b.elbows.l))
      }
      expect(worst).toBeLessThan(0.12)
    }
  })
})
