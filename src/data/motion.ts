// Movement patterns for the animated library. Each exercise points at one
// pattern; a pattern is two poses and a tempo, and the figure in between is
// drawn from those poses. Nothing here is traced from a book: the geometry is
// a plain two-link skeleton built from the numbers below.
export interface MotionParams {
  crouch: number // 0 standing tall, 1 deep knee bend
  torso: number // 0 upright, 1 hinged forward
  arm: number // shoulder angle in degrees: 0 arms down, 90 out front, 180 overhead
  elbow: number // 0 straight, 1 fully bent
  shrug: number // 0 shoulders down, 1 shoulders lifted
  abduct: number // 0 legs together, 1 leg out to the side
  posture: 'stand' | 'lie' | 'prone'
}

export interface MotionPattern {
  id: string
  nameEn: string
  nameAr: string
  tempoSec: number
  load?: 'bar' | 'dumbbell' | 'none' // what the hands (or shoulders) hold
  anchor?: 'hands' | 'shoulders'
  feetPlanted?: boolean // lying patterns whose feet belong on the floor
  from: MotionParams
  to: MotionParams
}

const pose = (over: Partial<MotionParams> = {}): MotionParams => ({
  crouch: 0,
  torso: 0,
  arm: 0,
  elbow: 0,
  shrug: 0,
  abduct: 0,
  posture: 'stand',
  ...over,
})

export const PATTERNS: Record<string, MotionPattern> = {
  squat: {
    id: 'squat',
    nameEn: 'Squat',
    nameAr: 'قرفصاء',
    load: 'bar',
    anchor: 'shoulders',
    tempoSec: 3,
    from: pose({ crouch: 0.05, arm: 35, elbow: 0.9 }),
    to: pose({ crouch: 1, torso: 0.28, arm: 35, elbow: 0.9 }),
  },
  hinge: {
    id: 'hinge',
    nameEn: 'Hinge',
    nameAr: 'ثني من الوسط',
    tempoSec: 3.4,
    from: pose({ crouch: 0.15, torso: 0.05 }),
    to: pose({ crouch: 0.35, torso: 0.85 }),
  },
  'horizontal-push': {
    id: 'horizontal-push',
    feetPlanted: true,
    nameEn: 'Horizontal push',
    nameAr: 'دفع أفقي',
    tempoSec: 3,
    from: pose({ posture: 'lie', arm: 80, elbow: 0.9 }),
    to: pose({ posture: 'lie', arm: 80, elbow: 0.05 }),
  },
  'vertical-push': {
    id: 'vertical-push',
    nameEn: 'Vertical push',
    nameAr: 'دفع لأعلى',
    load: 'bar',
    tempoSec: 3,
    from: pose({ arm: 95, elbow: 0.85 }),
    to: pose({ arm: 172, elbow: 0.05 }),
  },
  'horizontal-pull': {
    id: 'horizontal-pull',
    nameEn: 'Horizontal pull',
    nameAr: 'سحب أفقي',
    tempoSec: 3,
    from: pose({ torso: 0.55, arm: 88, elbow: 0.05 }),
    to: pose({ torso: 0.55, arm: 88, elbow: 0.95 }),
  },
  'vertical-pull': {
    id: 'vertical-pull',
    nameEn: 'Vertical pull',
    nameAr: 'سحب لأسفل',
    tempoSec: 3.2,
    from: pose({ arm: 168, elbow: 0.05 }),
    to: pose({ arm: 150, elbow: 0.95 }),
  },
  curl: {
    id: 'curl',
    nameEn: 'Elbow curl',
    nameAr: 'ثني الكوع',
    tempoSec: 2.6,
    from: pose({ arm: 8, elbow: 0.05 }),
    to: pose({ arm: 8, elbow: 1 }),
  },
  triceps: {
    id: 'triceps',
    nameEn: 'Elbow extension',
    nameAr: 'فرد الكوع',
    tempoSec: 2.6,
    from: pose({ arm: 85, elbow: 1 }),
    to: pose({ arm: 85, elbow: 0.05 }),
  },
  raise: {
    id: 'raise',
    nameEn: 'Arm raise',
    nameAr: 'رفع الذراع',
    load: 'dumbbell',
    tempoSec: 2.8,
    from: pose({ arm: 5, elbow: 0.15 }),
    to: pose({ arm: 88, elbow: 0.1 }),
  },
  shrug: {
    id: 'shrug',
    nameEn: 'Shrug',
    nameAr: 'رفع الكتف',
    load: 'dumbbell',
    tempoSec: 2.2,
    from: pose({ arm: 4, elbow: 0.05, shrug: 0 }),
    to: pose({ arm: 4, elbow: 0.05, shrug: 1 }),
  },
  'calf-raise': {
    id: 'calf-raise',
    nameEn: 'Calf raise',
    nameAr: 'رفع السمانة',
    load: 'dumbbell',
    tempoSec: 2.2,
    from: pose({ crouch: 0.05 }),
    to: pose({ crouch: -0.12 }),
  },
  plank: {
    id: 'plank',
    nameEn: 'Hold',
    nameAr: 'ثبات',
    load: 'none',
    tempoSec: 4,
    from: pose({ posture: 'prone', arm: 88, elbow: 0.12, torso: 0.02 }),
    to: pose({ posture: 'prone', arm: 78, elbow: 0.42, torso: 0.16 }),
  },
  crunch: {
    id: 'crunch',
    nameEn: 'Trunk curl',
    nameAr: 'ثني الجذع',
    load: 'none',
    tempoSec: 3,
    from: pose({ posture: 'lie', torso: 0.15 }),
    to: pose({ posture: 'lie', torso: 0.8 }),
  },
  'leg-curl': {
    id: 'leg-curl',
    nameEn: 'Knee flexion',
    nameAr: 'ثني الركبة',
    load: 'none',
    tempoSec: 2.8,
    from: pose({ posture: 'lie', crouch: 0.1 }),
    to: pose({ posture: 'lie', crouch: 0.95 }),
  },
  'leg-extension': {
    id: 'leg-extension',
    nameEn: 'Knee extension',
    nameAr: 'فرد الركبة',
    load: 'none',
    tempoSec: 2.8,
    from: pose({ crouch: 0.95, torso: 0.12 }),
    to: pose({ crouch: 0.05, torso: 0.12 }),
  },
  carry: {
    id: 'carry',
    nameEn: 'Carry',
    nameAr: 'حمل',
    load: 'dumbbell',
    tempoSec: 3,
    from: pose({ arm: 3, elbow: 0.1, crouch: 0.05 }),
    to: pose({ arm: 6, elbow: 0.16, crouch: 0.32 }),
  },
  'hip-abduction': {
    id: 'hip-abduction',
    nameEn: 'Hip abduction',
    nameAr: 'تبعيد الفخذ',
    load: 'none',
    tempoSec: 2.8,
    from: pose({ crouch: 0.35, abduct: 0 }),
    to: pose({ crouch: 0.35, abduct: 1 }),
  },
  'wrist-curl': {
    id: 'wrist-curl',
    nameEn: 'Wrist curl',
    nameAr: 'ثني الرسغ',
    load: 'dumbbell',
    tempoSec: 2.2,
    from: pose({ arm: 20, elbow: 0.35 }),
    to: pose({ arm: 20, elbow: 0.45 }),
  },
}

// Which pattern an exercise is drawn with. Kept explicit so a new exercise
// cannot silently fall into the wrong movement.
const BY_EXERCISE: Record<string, string> = {
  'barbell-curl': 'curl',
  'hammer-curl': 'curl',
  'preacher-curl': 'curl',
  'cable-triceps-pushdown': 'triceps',
  'skull-crusher': 'triceps',
  'bench-dip': 'triceps',
  'barbell-wrist-curl': 'wrist-curl',
  'reverse-wrist-curl': 'wrist-curl',
  'farmers-carry': 'carry',
  'pull-up': 'vertical-pull',
  'lat-pulldown': 'vertical-pull',
  'barbell-row': 'horizontal-pull',
  'seated-cable-row': 'horizontal-pull',
  'one-arm-dumbbell-row': 'horizontal-pull',
  'conventional-deadlift': 'hinge',
  'romanian-deadlift': 'hinge',
  'kettlebell-swing': 'hinge',
  'back-extension': 'hinge',
  'barbell-hip-thrust': 'hinge',
  'barbell-bench-press': 'horizontal-push',
  'incline-dumbbell-press': 'horizontal-push',
  'dumbbell-fly': 'horizontal-push',
  'cable-crossover': 'horizontal-push',
  'push-up': 'horizontal-push',
  'push-up-plus': 'horizontal-push',
  'chest-dip': 'horizontal-push',
  crunch: 'crunch',
  'cable-crunch': 'crunch',
  'hanging-leg-raise': 'crunch',
  plank: 'plank',
  'side-plank': 'plank',
  'cable-hip-adduction': 'hip-abduction',
  'band-lateral-walk': 'hip-abduction',
  'back-squat': 'squat',
  'leg-press': 'leg-extension',
  'walking-lunge': 'squat',
  'bulgarian-split-squat': 'squat',
  'leg-extension': 'leg-extension',
  'lying-leg-curl': 'leg-curl',
  'standing-calf-raise': 'calf-raise',
  'seated-calf-raise': 'calf-raise',
  'tibialis-raise': 'calf-raise',
  'overhead-barbell-press': 'vertical-push',
  'seated-dumbbell-press': 'vertical-push',
  'lateral-raise': 'raise',
  'front-raise': 'raise',
  'bent-over-reverse-fly': 'raise',
  'barbell-shrug': 'shrug',
  'face-pull': 'horizontal-pull',
}

export function patternIdFor(exerciseId: string): string {
  return BY_EXERCISE[exerciseId] ?? 'squat'
}

export function patternFor(exerciseId: string): MotionPattern {
  return PATTERNS[patternIdFor(exerciseId)] ?? PATTERNS.squat
}

export const MAPPED_EXERCISES = Object.keys(BY_EXERCISE)
