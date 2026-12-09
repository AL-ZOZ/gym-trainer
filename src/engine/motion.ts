import type { MotionParams } from '../data/motion'

// A schematic two-link skeleton. Everything is derived from the pose numbers in
// data/motion.ts, so a pattern is a few angles rather than hand-drawn frames.
export interface Point {
  x: number
  y: number
}

export interface Figure {
  head: Point
  headR: number
  shoulder: Point
  elbow: Point
  wrist: Point
  hip: Point
  knee: Point
  ankle: Point
  toe: Point
  farShoulder: Point
  farElbow: Point
  farWrist: Point
  farKnee: Point
  farAnkle: Point
  farToe: Point
  ground: number
  bench: number | null
  prone: boolean
}

const SHIN = 17
const THIGH = 17
const TORSO = 26
const UPPER_ARM = 12
const FOREARM = 11
const HEAD_R = 6
const GROUND = 92
const BENCH = 68
const FAR = -3.2 // how far the far-side limbs sit behind the near ones

export function ease(t: number): number {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function interpolate(a: MotionParams, b: MotionParams, t: number): MotionParams {
  return {
    crouch: lerp(a.crouch, b.crouch, t),
    torso: lerp(a.torso, b.torso, t),
    arm: lerp(a.arm, b.arm, t),
    elbow: lerp(a.elbow, b.elbow, t),
    shrug: lerp(a.shrug, b.shrug, t),
    abduct: lerp(a.abduct, b.abduct, t),
    posture: t < 0.5 ? a.posture : b.posture,
  }
}

function rotate(p: Point, degrees: number): Point {
  const r = (degrees * Math.PI) / 180
  return { x: p.x * Math.cos(r) - p.y * Math.sin(r), y: p.x * Math.sin(r) + p.y * Math.cos(r) }
}

const add = (p: Point, q: Point): Point => ({ x: p.x + q.x, y: p.y + q.y })
const scale = (p: Point, k: number): Point => ({ x: p.x * k, y: p.y * k })
const shift = (p: Point, dx: number, dy: number): Point => ({ x: p.x + dx, y: p.y + dy })

function standing(params: MotionParams): Figure {
  const ankle: Point = { x: 50, y: GROUND }
  const legLength = (SHIN + THIGH) * (1 - 0.42 * params.crouch)
  const hip: Point = { x: 50 + 3 * params.crouch, y: GROUND - legLength }
  const knee: Point = {
    x: (ankle.x + hip.x) / 2 + 8 * params.crouch,
    y: (ankle.y + hip.y) / 2,
  }

  const lean = params.torso * 0.9
  const up = { x: Math.sin(lean), y: -Math.cos(lean) }
  const shoulder: Point = {
    x: hip.x + up.x * TORSO,
    y: hip.y + up.y * TORSO - 4 * params.shrug,
  }
  const head: Point = {
    x: shoulder.x + up.x * (HEAD_R + 4),
    y: shoulder.y + up.y * (HEAD_R + 4),
  }

  const armDir = rotate({ x: 0, y: 1 }, -params.arm)
  const elbow = add(shoulder, scale(armDir, UPPER_ARM))
  const forearmDir = rotate(armDir, -130 * params.elbow)
  const wrist = add(elbow, scale(forearmDir, FOREARM))

  // The far side sits a little behind and, when a leg lifts out, further out.
  const farKnee: Point = { x: knee.x + FAR + 9 * params.abduct, y: knee.y }
  const farAnkle: Point = { x: ankle.x + FAR + 16 * params.abduct, y: ankle.y - 3 * params.abduct }

  return {
    head,
    headR: HEAD_R,
    shoulder,
    elbow,
    wrist,
    hip,
    knee,
    ankle,
    toe: { x: ankle.x + 6, y: ankle.y },
    farShoulder: shift(shoulder, FAR * 0.6, 1),
    farElbow: shift(elbow, FAR, 0),
    farWrist: shift(wrist, FAR * 1.2, 0),
    farKnee,
    farAnkle,
    farToe: { x: farAnkle.x + 6, y: farAnkle.y },
    ground: GROUND,
    bench: null,
    prone: false,
  }
}

function turn(figure: Figure, params: MotionParams, feetPlanted = false): Figure {
  if (params.posture === 'stand') return figure
  const degrees = params.posture === 'lie' ? -90 : 90
  const pivot = figure.hip
  const moved = (p: Point): Point => {
    const v = rotate({ x: p.x - pivot.x, y: p.y - pivot.y }, degrees)
    return { x: pivot.x + v.x, y: pivot.y + v.y }
  }
  const out: Figure = {
    head: moved(figure.head),
    headR: figure.headR,
    shoulder: moved(figure.shoulder),
    elbow: moved(figure.elbow),
    wrist: moved(figure.wrist),
    hip: moved(figure.hip),
    knee: moved(figure.knee),
    ankle: moved(figure.ankle),
    toe: moved(figure.toe),
    farShoulder: moved(figure.farShoulder),
    farElbow: moved(figure.farElbow),
    farWrist: moved(figure.farWrist),
    farKnee: moved(figure.farKnee),
    farAnkle: moved(figure.farAnkle),
    farToe: moved(figure.farToe),
    ground: GROUND,
    bench: params.posture === 'lie' ? BENCH : null,
    prone: params.posture === 'prone',
  }
  // Put the body on its surface: back on the bench when lying, hands and toes
  // on the floor when prone.
  const shiftY =
    params.posture === 'lie'
      ? BENCH - figure.headR - Math.max(out.hip.y, out.shoulder.y, out.head.y)
      : GROUND - 1 - Math.max(out.hip.y, out.knee.y, out.ankle.y, out.wrist.y)
  const lift = (p: Point): Point => ({ x: p.x, y: p.y + shiftY })
  const posed: Figure = {
    ...out,
    head: lift(out.head),
    shoulder: lift(out.shoulder),
    elbow: lift(out.elbow),
    wrist: lift(out.wrist),
    hip: lift(out.hip),
    knee: lift(out.knee),
    ankle: lift(out.ankle),
    toe: lift(out.toe),
    farShoulder: lift(out.farShoulder),
    farElbow: lift(out.farElbow),
    farWrist: lift(out.farWrist),
    farKnee: lift(out.farKnee),
    farAnkle: lift(out.farAnkle),
    farToe: lift(out.farToe),
  }
  if (params.posture === 'prone') {
    // Toes take the weight: the legs angle down to the floor while the body
    // stays a straight line from the shoulders back.
    const foot = (ankle: Point, toe: Point, sag: number): Pick<Figure, 'knee' | 'ankle' | 'toe'> => {
      const down: Point = { x: ankle.x, y: posed.ground - 6 }
      return {
        knee: {
          x: posed.hip.x + (down.x - posed.hip.x) / 2,
          y: posed.hip.y + (down.y - posed.hip.y) / 2 - sag,
        },
        ankle: down,
        toe: { x: toe.x, y: posed.ground },
      }
    }
    const near = foot(posed.ankle, posed.toe, 1)
    const far = foot(posed.farAnkle, posed.farToe, -1.5)
    return {
      ...posed,
      ...near,
      farKnee: far.knee,
      farAnkle: far.ankle,
      farToe: far.toe,
    }
  }
  if (!feetPlanted || params.posture !== 'lie') return posed
  // Feet on the floor, knees bent: the way a bench press is actually set up.
  const plant = (ankleX: number): Pick<Figure, 'knee' | 'ankle' | 'toe'> => {
    const ankle: Point = { x: ankleX, y: posed.ground - 1 }
    const dx = ankle.x - posed.hip.x
    const dy = ankle.y - posed.hip.y
    const d = Math.hypot(dx, dy) || 1
    const a = d / 2
    const h = Math.sqrt(Math.max(0, THIGH * THIGH - a * a))
    const mx = posed.hip.x + (dx * a) / d
    const my = posed.hip.y + (dy * a) / d
    const nx = -dy / d
    const ny = dx / d
    const kneeA = { x: mx + nx * h, y: my + ny * h }
    const kneeB = { x: mx - nx * h, y: my - ny * h }
    const knee = kneeA.y < kneeB.y ? kneeA : kneeB
    return { knee, ankle, toe: { x: ankle.x + 5, y: ankle.y } }
  }
  const near = plant(posed.hip.x + 24)
  const far = plant(posed.hip.x + 24 + FAR * 1.5)
  return { ...posed, ...near, farKnee: far.knee, farAnkle: far.ankle, farToe: far.toe }
}

export function figureAt(params: MotionParams, feetPlanted = false): Figure {
  return turn(standing(params), params, feetPlanted)
}

// The bar or dumbbell, drawn at the hands (or across the shoulders for a squat)
// and squared up to the limb holding it.
export function loadLine(figure: Figure, load: string, anchor: string): Point[] {
  if (load === 'none') return []
  const base = anchor === 'shoulders' ? figure.shoulder : figure.wrist
  const half = load === 'dumbbell' ? 5 : 13
  return [
    { x: base.x - half, y: base.y },
    { x: base.x + half, y: base.y },
  ]
}
