// The moving figure. Joint positions come from the movement a coach would
// describe (where the bar goes, where the hips go, feet planted) and the
// elbows and knees are solved to reach them, so form is geometry rather than
// hand-tuned angles. Pure maths, no renderer, so the form can be asserted.

export interface Vec3 {
  x: number
  y: number
  z: number
}

export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
export const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
export const mul = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k })
export const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z
export const len = (a: Vec3) => Math.sqrt(dot(a, a))
export const unit = (a: Vec3): Vec3 => {
  const l = len(a) || 1
  return mul(a, 1 / l)
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const vlerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  z: lerp(a.z, b.z, t),
})
export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t)
// Slow at the start, slow at the end: the way a controlled rep looks.
export const ease = (t: number) => t * t * (3 - 2 * t)
// The concentric half is driven, so it leaves faster than it arrives.
export const drive = (t: number) => 1 - (1 - t) * (1 - t)

export const DEG = Math.PI / 180

export const RIG = {
  shoulderX: 0.19,
  hipX: 0.10,
  upperArm: 0.30,
  forearm: 0.27,
  hand: 0.09,
  thigh: 0.44,
  shin: 0.42,
  spine: 0.34,
  neck: 0.11,
  headR: 0.105,
  ankleY: 0.08,
  foot: 0.20,
  benchTop: 0.45,
}

export interface Joints {
  pelvis: Vec3
  chest: Vec3
  neck: Vec3
  head: Vec3
  shoulders: { l: Vec3; r: Vec3 }
  elbows: { l: Vec3; r: Vec3 }
  wrists: { l: Vec3; r: Vec3 }
  hands: { l: Vec3; r: Vec3 }
  hips: { l: Vec3; r: Vec3 }
  knees: { l: Vec3; r: Vec3 }
  ankles: { l: Vec3; r: Vec3 }
  toes: { l: Vec3; r: Vec3 }
  bar: { center: Vec3; tilt: number } | null
  bench: boolean
  phase: string
}

// Two-bone solve. The middle joint sits off the root-to-target line in the
// direction the pole points, which is how a knee goes forward and an elbow
// goes out and back.
export function solveTwoBone(root: Vec3, target: Vec3, l1: number, l2: number, pole: Vec3): Vec3 {
  const to = sub(target, root)
  const d = Math.min(len(to), l1 + l2 - 1e-4)
  const u = unit(to)
  const p0 = sub(pole, mul(u, dot(pole, u)))
  const p = len(p0) < 1e-6 ? unit({ x: 0, y: 1, z: 0 }) : unit(p0)
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  return add(root, add(mul(u, a), mul(p, h)))
}

// Interior angle at the middle joint, in degrees. 180 is a straight limb.
export function jointAngle(root: Vec3, mid: Vec3, end: Vec3): number {
  const a = unit(sub(root, mid))
  const b = unit(sub(end, mid))
  return (Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180) / Math.PI
}

interface Tempo {
  cycle: number
  // Progress 0 is the start of the rep (the stretched position for a press or
  // a squat, the hanging position for a row) and 1 is the finish.
  progress: (t: number) => { p: number; phase: string }
}

const cycleAt = (t: number, cycle: number) => ((t % cycle) + cycle) % cycle

const benchTempo: Tempo = {
  cycle: 4.0,
  progress: (t) => {
    const at = cycleAt(t, 4.0)
    if (at < 2.0) return { p: ease(clamp01(at / 2.0)), phase: 'down' }
    if (at < 2.5) return { p: 1, phase: 'bottom' }
    if (at < 3.7) return { p: 1 - drive(clamp01((at - 2.5) / 1.2)), phase: 'up' }
    return { p: 0, phase: 'top' }
  },
}

const rowTempo: Tempo = {
  cycle: 3.2,
  progress: (t) => {
    const at = cycleAt(t, 3.2)
    if (at < 1.0) return { p: drive(clamp01(at / 1.0)), phase: 'pull' }
    if (at < 1.25) return { p: 1, phase: 'squeeze' }
    if (at < 2.95) return { p: 1 - ease(clamp01((at - 1.25) / 1.7)), phase: 'lower' }
    return { p: 0, phase: 'hang' }
  },
}

const squatTempo: Tempo = {
  cycle: 4.4,
  progress: (t) => {
    const at = cycleAt(t, 4.4)
    if (at < 2.2) return { p: ease(clamp01(at / 2.2)), phase: 'down' }
    if (at < 2.6) return { p: 1, phase: 'bottom' }
    if (at < 4.1) return { p: 1 - drive(clamp01((at - 2.6) / 1.5)), phase: 'up' }
    return { p: 0, phase: 'stand' }
  },
}

function legsFromHips(hips: { l: Vec3; r: Vec3 }, ankles: { l: Vec3; r: Vec3 }, poleZ: number) {
  const pole = { x: 0, y: 0, z: poleZ }
  const kl = solveTwoBone(hips.l, ankles.l, RIG.thigh, RIG.shin, pole)
  const kr = solveTwoBone(hips.r, ankles.r, RIG.thigh, RIG.shin, pole)
  return { l: kl, r: kr }
}

// The pole is given for the left side and mirrored, so both elbows flare out
// instead of both being pushed to the same side of the body.
function armsToBar(shoulders: { l: Vec3; r: Vec3 }, hands: { l: Vec3; r: Vec3 }, pole: Vec3) {
  const el = solveTwoBone(shoulders.l, hands.l, RIG.upperArm, RIG.forearm, pole)
  const er = solveTwoBone(shoulders.r, hands.r, RIG.upperArm, RIG.forearm, { x: -pole.x, y: pole.y, z: pole.z })
  const wl = vlerp(el, hands.l, RIG.forearm / (RIG.forearm + RIG.hand))
  const wr = vlerp(er, hands.r, RIG.forearm / (RIG.forearm + RIG.hand))
  return { elbows: { l: el, r: er }, wrists: { l: wl, r: wr } }
}

// Lying on a flat bench, feet planted, bar over the chest.
//
// The back rests on the pad, so the spine axis sits one torso-depth above the
// pad top, and the shoulder joints sit just above that. The bar comes down to
// the sternum and goes back up over the shoulder joints.
export function benchPoseAt(p: number, phase = 'bench'): Joints {
  const benchTop = RIG.benchTop
  const pelvis: Vec3 = { x: 0, y: benchTop + 0.101, z: 0.26 }
  const chest: Vec3 = { x: 0, y: benchTop + 0.112, z: -0.08 }
  const neck: Vec3 = add(chest, { x: 0, y: 0.012, z: -0.13 })
  const head: Vec3 = add(chest, { x: 0, y: 0.004, z: -0.255 })
  const shoulders = {
    l: { x: RIG.shoulderX, y: chest.y + 0.015, z: chest.z - 0.045 },
    r: { x: -RIG.shoulderX, y: chest.y + 0.015, z: chest.z - 0.045 },
  }
  const hips = { l: add(pelvis, { x: RIG.hipX, y: 0, z: 0 }), r: add(pelvis, { x: -RIG.hipX, y: 0, z: 0 }) }
  const ankles = {
    l: { x: 0.17, y: RIG.ankleY, z: 0.60 },
    r: { x: -0.17, y: RIG.ankleY, z: 0.60 },
  }
  const knees = legsFromHips(hips, ankles, 1)
  const toes = {
    l: { x: 0.17, y: RIG.ankleY - 0.04, z: 0.60 + RIG.foot },
    r: { x: -0.17, y: RIG.ankleY - 0.04, z: 0.60 + RIG.foot },
  }
  const barY = lerp(1.125, chest.y + 0.125, p)
  const barZ = lerp(shoulders.l.z + 0.01, chest.z + 0.07, p)
  const bar = { center: { x: 0, y: barY, z: barZ }, tilt: 0 }
  const grip = 0.30
  const hands = {
    l: { x: grip, y: barY, z: barZ },
    r: { x: -grip, y: barY, z: barZ },
  }
  const { elbows, wrists } = armsToBar(shoulders, hands, { x: 1, y: -0.5, z: 0.25 })
  return { pelvis, chest, neck, head, shoulders, elbows, wrists, hands, hips, knees, ankles, toes, bar, bench: true, phase }
}

export function benchPose(t: number): Joints {
  const { p, phase } = benchTempo.progress(t)
  return benchPoseAt(p, phase)
}

// Hinged over the bar, knees soft, pulling to the lower ribs.
export function rowPoseAt(p: number, phase = 'row'): Joints {
  const hinge = 47 * DEG
  const dir = { x: 0, y: Math.sin(hinge), z: Math.cos(hinge) }
  const pelvis: Vec3 = { x: 0, y: 0.80, z: -0.18 }
  const chest = add(pelvis, mul(dir, RIG.spine))
  const neck = add(chest, mul(dir, RIG.neck))
  const head = add(chest, mul(dir, RIG.neck + RIG.headR + 0.02))
  const shoulders = {
    l: { x: RIG.shoulderX, y: chest.y + 0.02, z: chest.z + 0.01 },
    r: { x: -RIG.shoulderX, y: chest.y + 0.02, z: chest.z + 0.01 },
  }
  const hips = { l: add(pelvis, { x: RIG.hipX, y: -0.02, z: 0 }), r: add(pelvis, { x: -RIG.hipX, y: -0.02, z: 0 }) }
  const ankles = {
    l: { x: 0.15, y: RIG.ankleY, z: 0.02 },
    r: { x: -0.15, y: RIG.ankleY, z: 0.02 },
  }
  const knees = legsFromHips(hips, ankles, 1)
  const toes = {
    l: { x: 0.15, y: RIG.ankleY - 0.04, z: 0.02 + RIG.foot },
    r: { x: -0.15, y: RIG.ankleY - 0.04, z: 0.02 + RIG.foot },
  }
  const barY = lerp(0.47, 0.83, p)
  const barZ = lerp(0.10, 0.15, p)
  const bar = { center: { x: 0, y: barY, z: barZ }, tilt: 0 }
  const hands = { l: { x: 0.34, y: barY, z: barZ }, r: { x: -0.34, y: barY, z: barZ } }
  const { elbows, wrists } = armsToBar(shoulders, hands, { x: 0.7, y: 0.25, z: -1 })
  return { pelvis, chest, neck, head, shoulders, elbows, wrists, hands, hips, knees, ankles, toes, bar, bench: false, phase }
}

export function rowPose(t: number): Joints {
  const { p, phase } = rowTempo.progress(t)
  return rowPoseAt(p, phase)
}

// Bar on the traps, feet planted, hips down between the heels.
export function squatPoseAt(p: number, phase = 'squat'): Joints {
  const hipY = lerp(0.965, 0.47, p)
  const hipZ = lerp(0.0, -0.15, p)
  const lean = lerp(5, 30, p) * DEG
  const dir = { x: 0, y: Math.cos(lean), z: Math.sin(lean) }
  const pelvis: Vec3 = { x: 0, y: hipY, z: hipZ }
  const chest = add(pelvis, mul(dir, RIG.spine))
  const neck = add(chest, mul(dir, RIG.neck))
  const head = add(chest, mul(dir, RIG.neck + RIG.headR + 0.03))
  const shoulders = {
    l: { x: RIG.shoulderX, y: chest.y + 0.02, z: chest.z },
    r: { x: -RIG.shoulderX, y: chest.y + 0.02, z: chest.z },
  }
  const hips = { l: add(pelvis, { x: RIG.hipX, y: -0.02, z: 0 }), r: add(pelvis, { x: -RIG.hipX, y: -0.02, z: 0 }) }
  const ankles = {
    l: { x: 0.17, y: RIG.ankleY, z: 0.0 },
    r: { x: -0.17, y: RIG.ankleY, z: 0.0 },
  }
  const knees = legsFromHips(hips, ankles, 1)
  const toes = {
    l: { x: 0.17, y: RIG.ankleY - 0.04, z: RIG.foot },
    r: { x: -0.17, y: RIG.ankleY - 0.04, z: RIG.foot },
  }
  // The bar sits across the traps, a hand's width behind the neck.
  const barC = { x: 0, y: chest.y + 0.08, z: chest.z - 0.07 }
  const bar = { center: barC, tilt: 0 }
  const hands = { l: { x: 0.26, y: barC.y, z: barC.z }, r: { x: -0.26, y: barC.y, z: barC.z } }
  // Under a squat bar the elbows hang down and back, close to the body. Solving
  // them to a grip that is only a hand's width from the shoulder throws them
  // out sideways, so the elbow is placed and the forearm follows.
  const elbows = {
    l: add(shoulders.l, { x: 0.03, y: -0.20, z: -0.16 }),
    r: add(shoulders.r, { x: -0.03, y: -0.20, z: -0.16 }),
  }
  const wrists = { l: vlerp(elbows.l, hands.l, 0.72), r: vlerp(elbows.r, hands.r, 0.72) }
  return { pelvis, chest, neck, head, shoulders, elbows, wrists, hands, hips, knees, ankles, toes, bar, bench: false, phase }
}

export function squatPose(t: number): Joints {
  const { p, phase } = squatTempo.progress(t)
  return squatPoseAt(p, phase)
}

// Standing, bar at the collar, pressed overhead in front of the face.
const pressTempo: Tempo = {
  cycle: 3.6,
  progress: (t) => {
    const at = cycleAt(t, 3.6)
    if (at < 1.15) return { p: drive(clamp01(at / 1.15)), phase: 'press' }
    if (at < 1.45) return { p: 1, phase: 'lockout' }
    if (at < 3.25) return { p: 1 - ease(clamp01((at - 1.45) / 1.8)), phase: 'lower' }
    return { p: 0, phase: 'rack' }
  },
}

export function overheadPressPoseAt(p: number, phase = 'press'): Joints {
  const pelvis: Vec3 = { x: 0, y: 0.965, z: 0 }
  const lean = lerp(5, 1, p) * DEG
  const dir = { x: 0, y: Math.cos(lean), z: Math.sin(lean) }
  const chest = add(pelvis, mul(dir, RIG.spine))
  const neck = add(chest, mul(dir, RIG.neck))
  const head = add(chest, mul(dir, RIG.neck + RIG.headR + 0.03))
  const shoulders = {
    l: { x: RIG.shoulderX, y: chest.y + 0.02, z: chest.z },
    r: { x: -RIG.shoulderX, y: chest.y + 0.02, z: chest.z },
  }
  const hips = { l: add(pelvis, { x: RIG.hipX, y: -0.02, z: 0 }), r: add(pelvis, { x: -RIG.hipX, y: -0.02, z: 0 }) }
  const ankles = {
    l: { x: 0.17, y: RIG.ankleY, z: 0 },
    r: { x: -0.17, y: RIG.ankleY, z: 0 },
  }
  const knees = legsFromHips(hips, ankles, 1)
  const toes = {
    l: { x: 0.17, y: RIG.ankleY - 0.04, z: RIG.foot },
    r: { x: -0.17, y: RIG.ankleY - 0.04, z: RIG.foot },
  }
  // The bar travels in front of the face: at the collar it sits a hand's width
  // ahead of the shoulders, and at lockout it is straight over them.
  const barY = lerp(chest.y + 0.10, head.y + 0.34, p)
  const barZ = lerp(chest.z + 0.13, chest.z + 0.03, p)
  // The hand mesh runs from the wrist to the fingertips, so the palm sits on the
  // bar and the fingers reach a hand's half past it, along the arm.
  const grip = 0.22
  const palm = { l: { x: grip, y: barY, z: barZ }, r: { x: -grip, y: barY, z: barZ } }
  const reach = (from: Vec3, to: Vec3) => add(to, mul(unit(sub(to, from)), RIG.hand * 0.7))
  const hands = { l: reach(shoulders.l, palm.l), r: reach(shoulders.r, palm.r) }
  const { elbows, wrists } = armsToBar(shoulders, hands, { x: 1, y: -0.35, z: 0.35 })
  const bar = { center: { x: 0, y: barY, z: barZ }, tilt: 0 }
  return { pelvis, chest, neck, head, shoulders, elbows, wrists, hands, hips, knees, ankles, toes, bar, bench: false, phase }
}

export function overheadPressPose(t: number): Joints {
  const { p, phase } = pressTempo.progress(t)
  return overheadPressPoseAt(p, phase)
}

// Hinge down to the bar on the floor, then stand up with it against the thighs.
const deadliftTempo: Tempo = {
  cycle: 4.6,
  progress: (t) => {
    const at = cycleAt(t, 4.6)
    if (at < 1.7) return { p: drive(clamp01(at / 1.7)), phase: 'pull' }
    if (at < 2.0) return { p: 1, phase: 'lockout' }
    if (at < 3.9) return { p: 1 - ease(clamp01((at - 2.0) / 1.9)), phase: 'lower' }
    return { p: 0, phase: 'floor' }
  },
}

export function deadliftPoseAt(p: number, phase = 'deadlift'): Joints {
  const hipY = lerp(0.68, 0.965, p)
  const hipZ = lerp(-0.10, 0.0, p)
  const lean = lerp(50, 6, p) * DEG
  const dir = { x: 0, y: Math.cos(lean), z: Math.sin(lean) }
  const pelvis: Vec3 = { x: 0, y: hipY, z: hipZ }
  const chest = add(pelvis, mul(dir, RIG.spine))
  const neck = add(chest, mul(dir, RIG.neck))
  const head = add(chest, mul(dir, RIG.neck + RIG.headR + 0.03))
  const shoulders = {
    l: { x: RIG.shoulderX, y: chest.y + 0.02, z: chest.z },
    r: { x: -RIG.shoulderX, y: chest.y + 0.02, z: chest.z },
  }
  const hips = { l: add(pelvis, { x: RIG.hipX, y: -0.02, z: 0 }), r: add(pelvis, { x: -RIG.hipX, y: -0.02, z: 0 }) }
  const ankles = {
    l: { x: 0.16, y: RIG.ankleY, z: 0 },
    r: { x: -0.16, y: RIG.ankleY, z: 0 },
  }
  const knees = legsFromHips(hips, ankles, 1)
  const toes = {
    l: { x: 0.16, y: RIG.ankleY - 0.04, z: RIG.foot },
    r: { x: -0.16, y: RIG.ankleY - 0.04, z: RIG.foot },
  }
  // Bar over the midfoot on the floor, then against the thighs at lockout.
  const barY = lerp(0.225, 0.79, p)
  const barZ = lerp(0.17, 0.05, p)
  const grip = 0.30
  const palm = { l: { x: grip, y: barY, z: barZ }, r: { x: -grip, y: barY, z: barZ } }
  const reach = (from: Vec3, to: Vec3) => add(to, mul(unit(sub(to, from)), RIG.hand * 0.7))
  const hands = { l: reach(shoulders.l, palm.l), r: reach(shoulders.r, palm.r) }
  const { elbows, wrists } = armsToBar(shoulders, hands, { x: 1, y: 0, z: 0.2 })
  const bar = { center: { x: 0, y: barY, z: barZ }, tilt: 0 }
  return { pelvis, chest, neck, head, shoulders, elbows, wrists, hands, hips, knees, ankles, toes, bar, bench: false, phase }
}

export function deadliftPose(t: number): Joints {
  const { p, phase } = deadliftTempo.progress(t)
  return deadliftPoseAt(p, phase)
}

// Elbows pinned at the sides, forearms swinging up to the chest.
const curlTempo: Tempo = {
  cycle: 3.0,
  progress: (t) => {
    const at = cycleAt(t, 3.0)
    if (at < 1.05) return { p: drive(clamp01(at / 1.05)), phase: 'curl' }
    if (at < 1.25) return { p: 1, phase: 'top' }
    if (at < 2.8) return { p: 1 - ease(clamp01((at - 1.25) / 1.55)), phase: 'lower' }
    return { p: 0, phase: 'hang' }
  },
}

export function curlPoseAt(p: number, phase = 'curl'): Joints {
  const pelvis: Vec3 = { x: 0, y: 0.965, z: 0 }
  const lean = 3 * DEG
  const dir = { x: 0, y: Math.cos(lean), z: Math.sin(lean) }
  const chest = add(pelvis, mul(dir, RIG.spine))
  const neck = add(chest, mul(dir, RIG.neck))
  const head = add(chest, mul(dir, RIG.neck + RIG.headR + 0.03))
  const shoulders = {
    l: { x: RIG.shoulderX, y: chest.y + 0.02, z: chest.z },
    r: { x: -RIG.shoulderX, y: chest.y + 0.02, z: chest.z },
  }
  const hips = { l: add(pelvis, { x: RIG.hipX, y: -0.02, z: 0 }), r: add(pelvis, { x: -RIG.hipX, y: -0.02, z: 0 }) }
  const ankles = {
    l: { x: 0.17, y: RIG.ankleY, z: 0 },
    r: { x: -0.17, y: RIG.ankleY, z: 0 },
  }
  const knees = legsFromHips(hips, ankles, 1)
  const toes = {
    l: { x: 0.17, y: RIG.ankleY - 0.04, z: RIG.foot },
    r: { x: -0.17, y: RIG.ankleY - 0.04, z: RIG.foot },
  }
  const elbows = {
    l: { x: RIG.shoulderX + 0.02, y: chest.y - 0.09, z: chest.z + 0.02 },
    r: { x: -RIG.shoulderX - 0.02, y: chest.y - 0.09, z: chest.z + 0.02 },
  }
  const arm = RIG.forearm + RIG.hand * 0.7
  const th = lerp(4, 125, p) * DEG
  // Palm on the bar; the fingers reach a hand's half past it along the forearm.
  const palm = {
    l: { x: elbows.l.x, y: elbows.l.y - arm * Math.cos(th), z: elbows.l.z + arm * Math.sin(th) },
    r: { x: elbows.r.x, y: elbows.r.y - arm * Math.cos(th), z: elbows.r.z + arm * Math.sin(th) },
  }
  const ahead = { x: 0, y: -Math.cos(th), z: Math.sin(th) }
  const hands = { l: add(palm.l, mul(ahead, RIG.hand * 0.7)), r: add(palm.r, mul(ahead, RIG.hand * 0.7)) }
  const wrists = { l: vlerp(elbows.l, hands.l, 0.72), r: vlerp(elbows.r, hands.r, 0.72) }
  const bar = { center: { x: 0, y: palm.l.y, z: palm.l.z }, tilt: 0 }
  return { pelvis, chest, neck, head, shoulders, elbows, wrists, hands, hips, knees, ankles, toes, bar, bench: false, phase }
}

export function curlPose(t: number): Joints {
  const { p, phase } = curlTempo.progress(t)
  return curlPoseAt(p, phase)
}

export type MoverId =
  | 'barbell-bench-press'
  | 'barbell-row'
  | 'back-squat'
  | 'overhead-barbell-press'
  | 'conventional-deadlift'
  | 'barbell-curl'


export const MOVERS: Record<MoverId, (t: number) => Joints> = {
  'barbell-bench-press': benchPose,
  'barbell-row': rowPose,
  'back-squat': squatPose,
  'overhead-barbell-press': overheadPressPose,
  'conventional-deadlift': deadliftPose,
  'barbell-curl': curlPose,
}

export const MOVER_AT: Record<MoverId, (p: number) => Joints> = {
  'barbell-bench-press': benchPoseAt,
  'barbell-row': rowPoseAt,
  'back-squat': squatPoseAt,
  'overhead-barbell-press': overheadPressPoseAt,
  'conventional-deadlift': deadliftPoseAt,
  'barbell-curl': curlPoseAt,
}

export const MOVER_CYCLE: Record<MoverId, number> = {
  'barbell-bench-press': benchTempo.cycle,
  'barbell-row': rowTempo.cycle,
  'back-squat': squatTempo.cycle,
  'overhead-barbell-press': pressTempo.cycle,
  'conventional-deadlift': deadliftTempo.cycle,
  'barbell-curl': curlTempo.cycle,
}

export function moverFor(id: string): MoverId | null {
  return (MOVERS as Record<string, (t: number) => Joints>)[id] ? (id as MoverId) : null
}

// Which joint the renderer should treat as the middle one for each limb.
export function kneeAngle(j: Joints): number {
  return jointAngle(j.hips.l, j.knees.l, j.ankles.l)
}
export function elbowAngle(j: Joints): number {
  return jointAngle(j.shoulders.l, j.elbows.l, j.hands.l)
}
