import { MESH_TO_MUSCLES } from '../data/anatomy3d'
import type { MuscleId } from '../data/types'

export interface MeshPick {
  group: string
  muscle: MuscleId | null
}

// A tap lands on a grouped mesh, not on a single muscle. If the mesh holds one
// muscle that is the pick; if it holds several, the group is the pick and the
// app asks which one. Meshes with no muscle in the library are not picks.
export function meshPick(meshKey: string): MeshPick | null {
  const muscles = MESH_TO_MUSCLES[meshKey] ?? []
  if (muscles.length === 0) return null
  return { group: meshKey, muscle: muscles.length === 1 ? muscles[0] : null }
}
