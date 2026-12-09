import type { MuscleId } from './types'

// Stylised muscle map: each muscle is drawn as one or more ovals laid over a
// body silhouette. Deliberately schematic, not a medical illustration: it has
// to read clearly at phone size and stay tappable. Muscles with several heads
// get several ovals so the shape reads as the muscle, not as a blob.
export type AnatomyView = 'front' | 'back' | 'side'

export const VIEWS: AnatomyView[] = ['front', 'back', 'side']

export interface RegionPart {
  cx: number
  cy: number
  rx: number
  ry: number
  rot?: number
}

export interface MuscleRegion {
  muscle: MuscleId
  parts: RegionPart[]
  mirror?: boolean
}

export const REGIONS: Record<AnatomyView, MuscleRegion[]> = {
  front: [
    { muscle: 'traps', parts: [{ cx: 100, cy: 72, rx: 14, ry: 5 }] },
    { muscle: 'traps', parts: [{ cx: 86, cy: 80, rx: 9, ry: 6, rot: -24 }], mirror: true },
    { muscle: 'delt_ant', parts: [{ cx: 66, cy: 96, rx: 8, ry: 11, rot: 10 }], mirror: true },
    { muscle: 'delt_lat', parts: [{ cx: 58, cy: 105, rx: 7, ry: 12, rot: -8 }], mirror: true },
    { muscle: 'pec_major', parts: [{ cx: 82, cy: 114, rx: 14, ry: 11, rot: -5 }], mirror: true },
    { muscle: 'pec_minor', parts: [{ cx: 76, cy: 130, rx: 6, ry: 4, rot: -12 }], mirror: true },
    { muscle: 'biceps', parts: [{ cx: 55, cy: 138, rx: 6, ry: 15, rot: 5 }], mirror: true },
    { muscle: 'brachialis', parts: [{ cx: 58, cy: 156, rx: 5, ry: 6, rot: 5 }], mirror: true },
    { muscle: 'forearm_flex', parts: [{ cx: 48, cy: 194, rx: 6, ry: 18, rot: 3 }], mirror: true },
    {
      muscle: 'rectus_abdominis',
      parts: [
        { cx: 95, cy: 150, rx: 5, ry: 6 },
        { cx: 105, cy: 150, rx: 5, ry: 6 },
        { cx: 95, cy: 166, rx: 5, ry: 6 },
        { cx: 105, cy: 166, rx: 5, ry: 6 },
        { cx: 95, cy: 182, rx: 5, ry: 6 },
        { cx: 105, cy: 182, rx: 5, ry: 6 },
      ],
    },
    { muscle: 'obliques_ext', parts: [{ cx: 84, cy: 158, rx: 4, ry: 12, rot: -6 }, { cx: 84, cy: 178, rx: 4, ry: 10, rot: -4 }], mirror: true },
    { muscle: 'obliques_int', parts: [{ cx: 88, cy: 162, rx: 3, ry: 10 }, { cx: 88, cy: 180, rx: 3, ry: 8 }], mirror: true },
    { muscle: 'transversus', parts: [{ cx: 100, cy: 196, rx: 13, ry: 6 }] },
    { muscle: 'adductors', parts: [{ cx: 94, cy: 264, rx: 4, ry: 16 }], mirror: true },
    {
      muscle: 'quads',
      parts: [
        { cx: 81, cy: 262, rx: 5, ry: 15 },
        { cx: 91, cy: 266, rx: 5, ry: 16 },
        { cx: 86, cy: 292, rx: 6, ry: 12 },
      ],
      mirror: true,
    },
    { muscle: 'tib_ant', parts: [{ cx: 85, cy: 352, rx: 4, ry: 18 }], mirror: true },
  ],
  back: [
    { muscle: 'traps', parts: [{ cx: 100, cy: 86, rx: 21, ry: 11 }] },
    { muscle: 'traps', parts: [{ cx: 86, cy: 97, rx: 8, ry: 7, rot: -20 }], mirror: true },
    { muscle: 'rhomboids', parts: [{ cx: 91, cy: 106, rx: 6, ry: 5, rot: -14 }], mirror: true },
    { muscle: 'delt_post', parts: [{ cx: 66, cy: 96, rx: 8, ry: 11, rot: 10 }], mirror: true },
    { muscle: 'delt_lat', parts: [{ cx: 58, cy: 105, rx: 7, ry: 12, rot: -8 }], mirror: true },
    { muscle: 'lats', parts: [{ cx: 82, cy: 132, rx: 12, ry: 20, rot: 8 }], mirror: true },
    { muscle: 'erector', parts: [{ cx: 94, cy: 150, rx: 4, ry: 32 }], mirror: true },
    { muscle: 'triceps', parts: [{ cx: 55, cy: 140, rx: 6, ry: 15, rot: 5 }], mirror: true },
    { muscle: 'forearm_ext', parts: [{ cx: 48, cy: 196, rx: 6, ry: 18, rot: 3 }], mirror: true },
    { muscle: 'glute_med', parts: [{ cx: 79, cy: 210, rx: 7, ry: 6 }], mirror: true },
    { muscle: 'glute_max', parts: [{ cx: 88, cy: 226, rx: 12, ry: 12 }], mirror: true },
    { muscle: 'hamstrings', parts: [{ cx: 82, cy: 264, rx: 5, ry: 15 }, { cx: 91, cy: 274, rx: 5, ry: 16 }], mirror: true },
    { muscle: 'gastroc', parts: [{ cx: 83, cy: 340, rx: 5, ry: 14 }, { cx: 89, cy: 344, rx: 4, ry: 12 }], mirror: true },
    { muscle: 'soleus', parts: [{ cx: 85, cy: 370, rx: 5, ry: 10 }], mirror: true },
  ],
  side: [
    { muscle: 'traps', parts: [{ cx: 102, cy: 82, rx: 12, ry: 6, rot: -12 }] },
    { muscle: 'delt_lat', parts: [{ cx: 97, cy: 100, rx: 9, ry: 11 }] },
    { muscle: 'pec_major', parts: [{ cx: 111, cy: 113, rx: 7, ry: 11 }] },
    { muscle: 'lats', parts: [{ cx: 93, cy: 130, rx: 7, ry: 17, rot: 6 }] },
    { muscle: 'erector', parts: [{ cx: 89, cy: 150, rx: 4, ry: 28 }] },
    { muscle: 'rectus_abdominis', parts: [{ cx: 108, cy: 148, rx: 4, ry: 8 }, { cx: 108, cy: 164, rx: 4, ry: 8 }, { cx: 108, cy: 180, rx: 4, ry: 7 }] },
    { muscle: 'glute_max', parts: [{ cx: 88, cy: 224, rx: 11, ry: 12 }] },
    { muscle: 'quads', parts: [{ cx: 101, cy: 264, rx: 5, ry: 14 }, { cx: 105, cy: 286, rx: 5, ry: 12 }] },
    { muscle: 'hamstrings', parts: [{ cx: 88, cy: 264, rx: 4, ry: 14 }, { cx: 89, cy: 284, rx: 4, ry: 12 }] },
    { muscle: 'gastroc', parts: [{ cx: 91, cy: 338, rx: 6, ry: 13 }] },
    { muscle: 'soleus', parts: [{ cx: 93, cy: 364, rx: 4, ry: 9 }] },
  ],
}

export const MUSCLES_IN_VIEW: Record<AnatomyView, MuscleId[]> = {
  front: Array.from(new Set(REGIONS.front.map((r) => r.muscle))),
  back: Array.from(new Set(REGIONS.back.map((r) => r.muscle))),
  side: Array.from(new Set(REGIONS.side.map((r) => r.muscle))),
}

// Pick the view where the muscle is drawn largest, so opening an exercise
// lands on the view that actually shows its target muscles.
export function bestViewFor(muscle: MuscleId): AnatomyView | null {
  let best: { view: AnatomyView; area: number } | null = null
  for (const view of VIEWS) {
    let area = 0
    for (const region of REGIONS[view]) {
      if (region.muscle !== muscle) continue
      for (const part of region.parts) area += Math.PI * part.rx * part.ry * (region.mirror ? 2 : 1)
    }
    if (area > 0 && (!best || area > best.area)) best = { view, area }
  }
  return best?.view ?? null
}
