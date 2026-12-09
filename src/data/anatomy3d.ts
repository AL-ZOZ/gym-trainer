import { MUSCLES } from './muscles'
import type { MuscleId } from './types'

// The 3D body is built from Z-Anatomy: one mesh per library muscle and side,
// named `<muscleId>_l` and `<muscleId>_r`. A tap lands on exactly one muscle.
const IDS: MuscleId[] = [
  'pec_major',
  'pec_minor',
  'delt_ant',
  'delt_lat',
  'delt_post',
  'traps',
  'lats',
  'rhomboids',
  'biceps',
  'triceps',
  'brachialis',
  'forearm_flex',
  'forearm_ext',
  'rectus_abdominis',
  'obliques_ext',
  'obliques_int',
  'transversus',
  'erector',
  'quads',
  'hamstrings',
  'glute_max',
  'glute_med',
  'adductors',
  'gastroc',
  'soleus',
  'tib_ant',
]

export const MESH_TO_MUSCLES: Record<string, MuscleId[]> = (() => {
  const out: Record<string, MuscleId[]> = {}
  for (const id of IDS) {
    out[`${id}_l`] = [id]
    out[`${id}_r`] = [id]
  }
  return out
})()

export const MUSCLE_TO_MESHES: Partial<Record<MuscleId, string[]>> = (() => {
  const out: Partial<Record<MuscleId, string[]>> = {}
  for (const [mesh, muscles] of Object.entries(MESH_TO_MUSCLES)) {
    for (const muscle of muscles) {
      out[muscle] = [...(out[muscle] ?? []), mesh]
    }
  }
  return out
})()

export const GROUP_LABEL: Record<string, { ar: string; en: string }> = (() => {
  const out: Record<string, { ar: string; en: string }> = {}
  for (const m of MUSCLES) {
    out[`${m.id}_l`] = { ar: m.nameAr, en: m.nameEn }
    out[`${m.id}_r`] = { ar: m.nameAr, en: m.nameEn }
  }
  return out
})()
