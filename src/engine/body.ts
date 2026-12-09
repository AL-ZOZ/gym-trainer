// The figure's surface, as rings of an ellipse swept along a path.
//
// A jointed limb made of cylinders reads as a wooden mannequin: every segment
// has one width, and the joints show as steps. This module builds each limb as
// a single smooth sweep through its joints with a radius profile that swells
// where the muscle belly is and narrows at the joint, and builds the torso from
// rings whose width and depth follow a real trunk (wide hips, waist, chest).
//
// Pure maths on plain vectors: no renderer, so the shape can be asserted.

import { RIG, add, dot, len, lerp, mul, sub, unit, type Joints, type Vec3 } from './mover'

export interface Ring {
  c: Vec3
  side: Vec3
  front: Vec3
  rx: number
  rz: number
}

export interface Part {
  id: string
  rings: Ring[]
  sides: number
}

const smooth = (t: number) => {
  const c = t < 0 ? 0 : t > 1 ? 1 : t
  return c * c * (3 - 2 * c)
}

export const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})

export type Knots = ReadonlyArray<readonly [number, number]>

// Piecewise smoothstep through [u, value] knots, clamped at both ends.
export function profile(knots: Knots, u: number): number {
  if (knots.length === 0) return 0
  if (u <= knots[0][0]) return knots[0][1]
  for (let i = 1; i < knots.length; i++) {
    if (u <= knots[i][0]) {
      const u0 = knots[i - 1][0]
      const v0 = knots[i - 1][1]
      const u1 = knots[i][0]
      const v1 = knots[i][1]
      const k = u1 === u0 ? 0 : (u - u0) / (u1 - u0)
      return lerp(v0, v1, smooth(k))
    }
  }
  return knots[knots.length - 1][1]
}

// A table row is [u, ...values]; each column interpolates the same way.
function table(rows: ReadonlyArray<readonly number[]>, u: number, column: number): number {
  const knots: Array<readonly [number, number]> = rows.map((r) => [r[0], r[column]] as const)
  return profile(knots, u)
}

function catmull(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  const t2 = t * t
  const t3 = t2 * t
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
  return {
    x: f(p0.x, p1.x, p2.x, p3.x),
    y: f(p0.y, p1.y, p2.y, p3.y),
    z: f(p0.z, p1.z, p2.z, p3.z),
  }
}

// A smooth path that still passes through all three points: two Catmull-Rom
// halves, with the outer tangents reflected so the ends do not flare.
export function samplePath(a: Vec3, mid: Vec3, b: Vec3, n: number): Vec3[] {
  const before = add(a, sub(a, mid))
  const after = add(b, sub(b, mid))
  const out: Vec3[] = []
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1)
    out.push(u <= 0.5 ? catmull(before, a, mid, b, u * 2) : catmull(a, mid, b, after, (u - 0.5) * 2))
  }
  return out
}

interface Frame {
  t: Vec3
  side: Vec3
  front: Vec3
}

// Frames along the path, carried from one sample to the next so the surface
// does not twist when the limb bends.
function transport(path: Vec3[], ref: Vec3): Frame[] {
  const n = path.length
  const tangents: Vec3[] = []
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)]
    const b = path[Math.min(n - 1, i + 1)]
    const t = unit(sub(b, a))
    tangents.push(len(t) > 0.5 ? t : { x: 0, y: 1, z: 0 })
  }
  let side = sub(ref, mul(tangents[0], dot(ref, tangents[0])))
  if (len(side) < 0.3) side = cross(tangents[0], { x: 0, y: 0, z: 1 })
  side = unit(side)
  const out: Frame[] = []
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      const carried = sub(side, mul(tangents[i], dot(side, tangents[i])))
      if (len(carried) > 0.3) side = unit(carried)
    }
    const front = unit(cross(tangents[i], side))
    out.push({ t: tangents[i], side, front: len(front) > 0.5 ? front : { x: 0, y: 0, z: 1 } })
  }
  return out
}

// One smooth limb through root, joint and end.
export function limbPart(
  id: string,
  a: Vec3,
  mid: Vec3,
  b: Vec3,
  knots: Knots,
  sides: number,
  ref: Vec3,
  squash = 0.94,
  samples = 22,
): Part {
  const path = samplePath(a, mid, b, samples)
  const frames = transport(path, ref)
  const rings = path.map((c, i) => {
    const rx = profile(knots, i / (samples - 1))
    return { c, side: frames[i].side, front: frames[i].front, rx, rz: rx * squash }
  })
  return { id, rings, sides }
}

// u is measured in spine lengths: 0 at the pelvis, 1 at the chest.
const TORSO: ReadonlyArray<readonly [number, number, number, number]> = [
  [-0.52, 0.048, 0.042, -0.004], // closed between the thighs
  [-0.34, 0.108, 0.082, -0.012], // under the pelvis
  [-0.2, 0.132, 0.094, -0.014], // glutes
  [0.0, 0.147, 0.101, 0.0], // hips, widest
  [0.2, 0.126, 0.089, 0.006], // waist
  [0.42, 0.137, 0.098, 0.014], // lower ribs
  [0.64, 0.155, 0.11, 0.022], // chest
  [0.86, 0.168, 0.099, 0.012], // upper chest, the shoulder line
  [1.02, 0.096, 0.072, 0.004], // trapezius sloping to the neck
  [1.12, 0.062, 0.055, 0.002], // neck base
]

export function torsoPart(j: Joints): Part {
  const spine = unit(sub(j.chest, j.pelvis))
  const side = unit(sub(j.shoulders.l, j.shoulders.r))
  const front = unit(cross(side, spine))
  const face = len(front) > 0.5 ? front : { x: 0, y: 0, z: 1 }
  const rings: Ring[] = []
  const n = 20
  for (let i = 0; i < n; i++) {
    const u = -0.52 + 1.64 * (i / (n - 1))
    const c = add(add(j.pelvis, mul(spine, u * RIG.spine)), mul(face, table(TORSO, u, 3)))
    rings.push({
      c,
      side,
      front: face,
      rx: table(TORSO, u, 1),
      rz: table(TORSO, u, 2),
    })
  }
  return { id: 'torso', rings, sides: 20 }
}

export function neckPart(j: Joints): Part {
  const spine = unit(sub(j.chest, j.pelvis))
  const base = add(j.chest, mul(spine, RIG.spine * 0.02))
  return limbPart('neck', base, lerp3(base, j.neck, 0.5), j.neck, [[0, 0.062], [0.4, 0.052], [1, 0.046]], 14, {
    x: 1,
    y: 0,
    z: 0,
  })
}

export function headPart(j: Joints): Part {
  const dir = unit(sub(j.head, j.neck))
  const base = sub(j.neck, mul(dir, 0.03))
  const top = add(j.head, mul(dir, RIG.headR * 1.02))
  return limbPart(
    'head',
    base,
    j.head,
    top,
    [[0, 0.038], [0.16, 0.058], [0.38, 0.074], [0.58, 0.082], [0.78, 0.076], [0.92, 0.055], [1, 0.026]],
    18,
    { x: 1, y: 0, z: 0 },
    1.06,
    16,
  )
}

// A deltoid cap: it ties the arm into the trunk instead of leaving a gap.
export function deltoidPart(id: string, shoulder: Vec3, elbow: Vec3): Part {
  const dir = unit(sub(elbow, shoulder))
  const a = sub(shoulder, mul(dir, 0.075))
  const b = add(shoulder, mul(dir, 0.125))
  return limbPart(id, a, lerp3(a, b, 0.42), b, [[0, 0.058], [0.34, 0.079], [0.7, 0.066], [1, 0.032]], 16, {
    x: 0,
    y: 1,
    z: 0,
  })
}

// A fist closed round the bar: rings across the grip, with a knuckle ridge.
export function fistPart(id: string, hand: Vec3, barDir: Vec3, up: Vec3): Part {
  const dir = unit(barDir)
  const side = unit(sub(up, mul(dir, dot(up, dir))))
  const front = unit(cross(dir, side))
  const half = 0.058
  const a = sub(hand, mul(dir, half))
  const b = add(hand, mul(dir, half))
  const part = limbPart(id, a, hand, b, [[0, 0.03], [0.22, 0.046], [0.55, 0.05], [0.8, 0.044], [1, 0.026]], 14, side, 0.86, 8)
  // The knuckles sit on the far side of the grip, which is what reads as a hand.
  for (const ring of part.rings) {
    const k = Math.max(0, 1 - Math.abs(0.55 - 0.55) / 0.5)
    ring.c = add(ring.c, mul(front, 0.008 * k))
  }
  return part
}

// A foot from heel to toe, flat on the floor: a rounded heel, a narrower arch
// and a wider toe box, with the sole on the ground.
export function footPart(id: string, ankle: Vec3, toe: Vec3): Part {
  const axis = unit(sub(toe, ankle))
  const side = unit(cross({ x: 0, y: 1, z: 0 }, axis))
  const front = unit(cross(axis, side))
  const reach = len(sub(toe, ankle))
  const heel = sub(ankle, mul(axis, 0.055))
  const rx = [[0, 0.03], [0.18, 0.042], [0.5, 0.044], [0.8, 0.05], [1, 0.038]] as const
  const rz = [[0, 0.055], [0.18, 0.05], [0.5, 0.042], [0.8, 0.034], [1, 0.022]] as const
  const rings: Ring[] = []
  const n = 9
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1)
    const c = add(heel, mul(axis, (reach + 0.055) * u))
    const depth = profile(rz, u)
    const centreY = Math.max(RIG.ankleY - 0.035, depth)
    rings.push({ c: { x: c.x, y: centreY, z: c.z }, side, front, rx: profile(rx, u), rz: depth })
  }
  return { id, rings, sides: 14 }
}

export function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) }
}

// Round off both ends of a sweep so no open rim shows: extra rings step along
// the end tangent while the radius closes like a dome.
export function capped(part: Part): Part {
  const r = part.rings
  if (r.length < 2) return part
  const dome = (end: Ring, prev: Ring): Ring[] => {
    const d = unit(sub(end.c, prev.c))
    const base = Math.max(end.rx, end.rz)
    return [
      [0.35, 0.86],
      [0.7, 0.55],
      [0.93, 0.2],
      [1.0, 0.02],
    ].map(([off, k]) => ({
      c: add(end.c, mul(d, base * 0.9 * off)),
      side: end.side,
      front: end.front,
      rx: end.rx * k,
      rz: end.rz * k,
    }))
  }
  const tail = dome(r[r.length - 1], r[r.length - 2])
  const headRings = dome(r[0], r[1]).reverse()
  return { ...part, rings: [...headRings, ...r, ...tail] }
}

// A ball that fills a joint, so the sweeps on either side blend into it.
export function ball(id: string, c: Vec3, rx: number, rz = rx, axis: Vec3 = { x: 0, y: 1, z: 0 }, sides = 14): Part {
  const t = unit(axis)
  const ref = Math.abs(t.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 }
  const side = unit(sub(ref, mul(t, dot(ref, t))))
  const front = unit(cross(t, side))
  const rings: Ring[] = []
  const n = 9
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.PI * (i + 0.5)) / n
    const k = Math.cos(a)
    rings.push({ c: add(c, mul(t, Math.sin(a) * Math.max(rx, rz))), side, front, rx: rx * k, rz: rz * k })
  }
  return { id, rings, sides }
}

// Nose and jaw: the profile that makes the head read as a face, not an egg.
function faceParts(j: Joints, face: Vec3): Part[] {
  const up = unit(sub(j.head, j.neck))
  const side = unit(sub(j.shoulders.l, j.shoulders.r))
  const r = RIG.headR
  const nose = ball('nose', add(add(j.head, mul(face, r * 1.0)), mul(up, -r * 0.1)), 0.012, 0.016, face, 8)
  const brow = ball('brow', add(add(j.head, mul(face, r * 0.88)), mul(up, r * 0.28)), 0.05, 0.03, side, 10)
  const jaw = ball('jaw', add(add(j.head, mul(face, r * 0.5)), mul(up, -r * 0.62)), 0.05, 0.05, up, 12)
  return [nose, brow, jaw]
}

// Every surface of the figure for one pose, in a fixed order so the renderer
// can keep one buffer per part and only rewrite the numbers each frame.
export function figureParts(j: Joints): Part[] {
  const barDir = j.bar ? sub(j.bar.center, j.bar.center) : { x: 1, y: 0, z: 0 }
  void barDir
  const across = unit(sub(j.shoulders.l, j.shoulders.r))
  const up = unit(cross(across, sub(j.chest, j.pelvis)))
  const parts: Part[] = [torsoPart(j), neckPart(j), headPart(j)]

  const sides = ['l', 'r'] as const
  for (const s of sides) {
    parts.push(deltoidPart(`delt-${s}`, j.shoulders[s], j.elbows[s]))
    parts.push(
      limbPart(
        `arm-${s}`,
        sub(j.shoulders[s], mul(unit(sub(j.elbows[s], j.shoulders[s])), 0.055)),
        j.elbows[s],
        j.wrists[s],
        [[0, 0.058], [0.16, 0.062], [0.42, 0.045], [0.56, 0.04], [0.76, 0.048], [1, 0.031]],
        14,
        up,
        0.93,
      ),
    )
    parts.push(
      limbPart(
        `leg-${s}`,
        add(j.hips[s], mul(unit(sub(j.hips[s], j.knees[s])), 0.06)),
        j.knees[s],
        j.ankles[s],
        [[0, 0.1], [0.2, 0.098], [0.48, 0.062], [0.66, 0.073], [1, 0.038]],
        16,
        across,
        0.95,
      ),
    )
    parts.push(footPart(`foot-${s}`, j.ankles[s], j.toes[s]))
    parts.push(fistPart(`hand-${s}`, j.hands[s], across, up))
  }
  const spine = unit(sub(j.chest, j.pelvis))
  const face0 = unit(cross(across, spine))
  const face = len(face0) > 0.5 ? face0 : { x: 0, y: 0, z: 1 }
  parts.push(...faceParts(j, face))
  for (const s of sides) {
    parts.push(ball(`sh-${s}`, j.shoulders[s], 0.072, 0.066))
    parts.push(ball(`el-${s}`, j.elbows[s], 0.046))
    parts.push(ball(`wr-${s}`, j.wrists[s], 0.032))
    parts.push(ball(`hp-${s}`, j.hips[s], 0.098, 0.094))
    parts.push(ball(`kn-${s}`, j.knees[s], 0.058))
    parts.push(ball(`an-${s}`, j.ankles[s], 0.04))
  }
  return parts.map((q) => (q.id.startsWith('torso') || q.id.startsWith('foot') ? capped(q) : q.id.length <= 5 && q.id.includes('-') && q.id !== 'arm-l' && q.id !== 'arm-r' && q.id !== 'leg-l' && q.id !== 'leg-r' && !q.id.startsWith('delt') && !q.id.startsWith('hand') ? q : capped(q)))
}
